// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, commeCompte, comptesDeTest, creerBase, lireMigration, type ComptesDeTest } from "./outils/base";

// Anti-spam (12/12, ton choix) : un même compte ne peut pas avoir deux annonces ouvertes au même titre ou à la même
// description (majuscules, accents et espaces ignorés), ni en publiant, ni en modifiant, ni en rouvrant. Vérifié par
// la base, même par requête directe. Avec Sam et Léa. Et le ménage des 3 « Vibe coding » de Mat (ton choix après
// alerte) : la plus ancienne est gardée, les doublons supprimés.
const MIGRATION = "20261212120000_annonces_sans_doublon.sql";
let base: PGlite;
let comptes: ComptesDeTest;

beforeAll(async () => {
  base = await creerBase();
  comptes = await comptesDeTest(base);
}, 60_000);

beforeEach(async () => {
  await commeAdministrateur(base);
  await base.exec("begin");
});

afterEach(async () => {
  await base.exec("rollback");
});

async function essayer(sql: string, params: unknown[] = []) {
  await base.exec("savepoint essai");
  try {
    const r = await base.query<Record<string, unknown>>(sql, params);
    await base.exec("release savepoint essai");
    return { refuse: false, rows: r.rows, message: "" };
  } catch (e) {
    await base.exec("rollback to savepoint essai");
    return { refuse: true, rows: [] as Record<string, unknown>[], message: (e as Error).message };
  }
}

const DESCRIPTION = "Je fais des photos de vos soirées et de vos galas, retouches comprises.";
const publier = (titre: string, description = DESCRIPTION) =>
  essayer("insert into public.annonces (type, categorie, titre, description) values ('propose', 'photo', $1, $2) returning id", [titre, description]);

describe("anti-doublon : la base refuse le spam d'un même compte", () => {
  test("Sam ne peut pas publier deux fois le même titre, même écrit autrement", async () => {
    await commeCompte(base, comptes.sam);
    expect((await publier("Photos de soirées")).refuse).toBe(false);
    for (const titre of ["photos de soirées", "PHOTOS DE SOIRÉES", "Photos   de soirees"]) {
      const r = await publier(titre, `Une autre description pour le titre ${titre}, assez longue.`);
      expect(r.refuse, titre).toBe(true);
      expect(r.message).toContain("en double");
    }
  });

  test("ni la même description sous un autre titre", async () => {
    await commeCompte(base, comptes.sam);
    expect((await publier("Photos de soirées")).refuse).toBe(false);
    const r = await publier("Shooting de gala", "je fais des photos de vos SOIREES et de vos galas,   retouches comprises.");
    expect(r.refuse).toBe(true);
    expect(r.message).toContain("en double");
  });

  test("une annonce vraiment différente passe ; Léa peut reprendre le titre de Sam (autre compte)", async () => {
    await commeCompte(base, comptes.sam);
    expect((await publier("Photos de soirées")).refuse).toBe(false);
    expect((await publier("Montage de tes vidéos", "Je monte tes vidéos de voyage ou de soirée en un week-end.")).refuse).toBe(false);
    await commeCompte(base, comptes.lea);
    expect((await publier("Photos de soirées")).refuse).toBe(false);
  });

  test("une annonce close ne bloque pas ; rouvrir un doublon est refusé", async () => {
    await commeCompte(base, comptes.sam);
    const premiere = String((await publier("Photos de soirées")).rows[0].id);
    expect((await essayer("update public.annonces set statut = 'pourvue' where id = $1", [premiere])).refuse).toBe(false);
    expect((await publier("Photos de soirées")).refuse).toBe(false);
    const r = await essayer("update public.annonces set statut = 'ouverte' where id = $1 returning id", [premiere]);
    expect(r.refuse).toBe(true);
  });

  test("modifier une annonce pour copier une autre annonce ouverte est refusé ; la modifier elle-même passe", async () => {
    await commeCompte(base, comptes.sam);
    await publier("Photos de soirées");
    const autre = String((await publier("Montage de tes vidéos", "Je monte tes vidéos de voyage ou de soirée en un week-end.")).rows[0].id);
    expect((await essayer("update public.annonces set titre = 'Photos de soirées' where id = $1 returning id", [autre])).refuse).toBe(true);
    expect((await essayer("update public.annonces set titre = 'Montage de tes vidéos TikTok' where id = $1 returning id", [autre])).refuse).toBe(false);
  });
});

describe("ménage des doublons « Vibe coding » (migration, ton choix après alerte)", () => {
  test("la plus ancienne est gardée, les doublons du même compte supprimés ; rien d'autre n'est touché", async () => {
    const vierge = await creerBase({ sauf: MIGRATION });
    const c = await comptesDeTest(vierge);
    await commeAdministrateur(vierge);
    const inserer = (auteur: string, titre: string, description: string, minutes: number, exemple = false) =>
      vierge.query(
        "insert into public.annonces (auteur, type, categorie, titre, description, cree_le, exemple) values ($1, 'propose', 'dev', $2, $3, now() - make_interval(mins => $4), $5) returning id",
        [auteur, titre, description, minutes, exemple],
      );
    const garde = (await inserer(c.sam, "Vibe coding", "je fais des super cours de vibe coding", 30)).rows[0] as { id: string };
    await inserer(c.sam, "Vibe coding", "je fais des super cours de vibe coding", 20);
    await inserer(c.sam, "vibe   coding", "je fais des super cours de vibe coding", 10);
    await inserer(c.lea, "Vibe coding", "je fais des super cours de vibe coding", 5);
    await inserer(c.sam, "Photos de soirées", DESCRIPTION, 1);
    await vierge.exec(lireMigration(MIGRATION));
    const restantes = await vierge.query<{ id: string; auteur: string; titre: string }>("select id, auteur, titre from public.annonces order by cree_le");
    expect(restantes.rows.filter((a) => a.auteur === c.sam && a.titre.toLowerCase().includes("vibe")).map((a) => a.id)).toEqual([garde.id]);
    expect(restantes.rows.filter((a) => a.auteur === c.lea)).toHaveLength(1);
    expect(restantes.rows.some((a) => a.titre === "Photos de soirées")).toBe(true);
    await vierge.close();
  }, 60_000);
});
