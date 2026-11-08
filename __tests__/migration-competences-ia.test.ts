// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, commeCompte, commeVisiteur, comptesDeTest, creerBase, type ComptesDeTest } from "./outils/base";

// Lot D : compétences du profil public (règle d'or 2 : chacun ne modifie que les siennes) et limites
// quotidiennes des IA, comptées par la base (impossible à contourner par une requête directe).
let base: PGlite;
let c: ComptesDeTest;

beforeAll(async () => {
  base = await creerBase();
  c = await comptesDeTest(base);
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
    const r = await base.query(sql, params);
    await base.exec("release savepoint essai");
    return { refuse: false, lignes: r.affectedRows || r.rows.length, rows: r.rows as Record<string, unknown>[] };
  } catch (e) {
    await base.exec("rollback to savepoint essai");
    return { refuse: true, lignes: 0, rows: [], message: (e as Error).message };
  }
}

const lignes = async (sql: string, params: unknown[] = []) => (await base.query<Record<string, unknown>>(sql, params)).rows;
const competencesDe = async (id: string) => {
  await commeAdministrateur(base);
  return (await lignes("select competences from public.profils where id = $1", [id]))[0]?.competences;
};

describe("compétences (profil public)", () => {
  test("un compte neuf n'a aucune compétence ; Sam enregistre les siennes, lisibles par tous, même sans compte", async () => {
    expect(await competencesDe(c.sam)).toEqual([]);
    await commeCompte(base, c.sam);
    expect(await essayer("update public.profils set competences = $1 where id = $2", [["Photo", "Retouche Lightroom", "Vidéo"], c.sam])).toMatchObject({ refuse: false, lignes: 1 });
    await commeVisiteur(base);
    expect(await lignes("select competences from public.profils where id = $1", [c.sam])).toEqual([{ competences: ["Photo", "Retouche Lightroom", "Vidéo"] }]);
  });

  test("Intrus ne peut pas modifier les compétences de Sam, même par requête directe (0 ligne)", async () => {
    await commeCompte(base, c.sam);
    await base.query("update public.profils set competences = $1 where id = $2", [["Photo"], c.sam]);
    await commeCompte(base, c.intrus);
    expect(await essayer("update public.profils set competences = $1 where id = $2", [["Pirate"], c.sam])).toMatchObject({ lignes: 0 });
    expect(await essayer("update public.profils set competences = '{}' where true")).toMatchObject({ lignes: 1 });
    expect(await competencesDe(c.sam)).toEqual(["Photo"]);
  });

  test("le prénom reste non modifiable, même par son propriétaire ; un visiteur ne modifie rien", async () => {
    await commeCompte(base, c.sam);
    expect(await essayer("update public.profils set prenom = 'Samuel' where id = $1", [c.sam])).toMatchObject({ refuse: true });
    expect(await essayer("update public.profils set competences = $1, prenom = 'Samuel' where id = $2", [["Photo"], c.sam])).toMatchObject({ refuse: true });
    await commeVisiteur(base);
    expect(await essayer("update public.profils set competences = $1 where id = $2", [["Photo"], c.sam])).toMatchObject({ refuse: true });
  });

  test.each([
    ["11 compétences", Array.from({ length: 11 }, (_, i) => `Compétence ${String.fromCharCode(65 + i)}`)],
    ["plus de 40 caractères", ["A".repeat(41)]],
    ["vide", [""]],
    ["espace au bord", [" Photo"]],
    ["doublon (majuscules comprises)", ["Photo", "photo"]],
    ["un numéro de téléphone", ["06 12 34 56 78"]],
    ["un email", ["sam@mail.fr"]],
    ["un lien", ["monsite.fr"]],
    ["un @pseudo", ["@sam_photo"]],
    ["du code", ["<script>"]],
    ["un caractère de contrôle", ["Photo\u0007"]],
  ])("la base refuse une liste de compétences avec %s", async (_, liste) => {
    await commeCompte(base, c.sam);
    expect(await essayer("update public.profils set competences = $1 where id = $2", [liste, c.sam])).toMatchObject({ refuse: true });
  });

  test("10 compétences de 40 caractères, accents et emojis compris, sont acceptées", async () => {
    const liste = Array.from({ length: 10 }, (_, i) => `${"é".repeat(38)}${i}📷`);
    await commeCompte(base, c.lea);
    expect(await essayer("update public.profils set competences = $1 where id = $2", [liste, c.lea])).toMatchObject({ refuse: false, lignes: 1 });
  });
});

describe("limites quotidiennes des IA", () => {
  test("5 analyses de CV par jour : la 6e est refusée, le compteur ne bouge plus", async () => {
    await commeCompte(base, c.sam);
    const reponses = [];
    for (let i = 0; i < 7; i++) reponses.push((await lignes("select public.consommer_ia('cv') as ok"))[0].ok);
    expect(reponses).toEqual([true, true, true, true, true, false, false]);
    expect(await lignes("select public.reste_ia('cv') as reste")).toEqual([{ reste: 0 }]);
    expect(await lignes("select usage, nombre from public.usages_ia")).toEqual([{ usage: "cv", nombre: 5 }]);
  });

  test("20 rédactions et 20 suggestions par jour, comptées à part, et à part pour chaque compte", async () => {
    await commeCompte(base, c.lea);
    for (let i = 0; i < 20; i++) expect((await lignes("select public.consommer_ia('redaction') as ok"))[0].ok).toBe(true);
    expect((await lignes("select public.consommer_ia('redaction') as ok"))[0].ok).toBe(false);
    expect(await lignes("select public.reste_ia('suggestion') as reste")).toEqual([{ reste: 20 }]);
    await commeCompte(base, c.sam);
    expect(await lignes("select public.reste_ia('redaction') as reste")).toEqual([{ reste: 20 }]);
  });

  test("personne ne remet son compteur à zéro ni n'écrit dans celui d'un autre, même par requête directe", async () => {
    await commeCompte(base, c.sam);
    await lignes("select public.consommer_ia('cv')");
    expect(await essayer("update public.usages_ia set nombre = 1")).toMatchObject({ refuse: true });
    expect(await essayer("delete from public.usages_ia")).toMatchObject({ refuse: true });
    expect(await essayer("insert into public.usages_ia (compte, usage, jour, nombre) values ($1, 'cv', current_date + 1, 1)", [c.sam])).toMatchObject({ refuse: true });
    await commeCompte(base, c.intrus);
    expect(await lignes("select * from public.usages_ia")).toEqual([]);
  });

  test("un visiteur ne peut ni consommer ni lire un compteur ; un usage inconnu est refusé", async () => {
    await commeVisiteur(base);
    expect(await essayer("select public.consommer_ia('cv')")).toMatchObject({ refuse: true });
    expect(await essayer("select public.reste_ia('cv')")).toMatchObject({ refuse: true });
    expect(await essayer("select * from public.usages_ia")).toMatchObject({ refuse: true });
    await commeCompte(base, c.sam);
    expect(await essayer("select public.consommer_ia('illimite')")).toMatchObject({ refuse: true });
  });

  test("supprimer le compte efface ses compteurs", async () => {
    await commeCompte(base, c.sam);
    await lignes("select public.consommer_ia('cv')");
    await commeAdministrateur(base);
    await base.query("delete from auth.users where id = $1", [c.sam]);
    expect(await lignes("select 1 from public.usages_ia where compte = $1", [c.sam])).toHaveLength(0);
  });
});
