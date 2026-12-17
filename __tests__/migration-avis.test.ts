// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, commeCompte, commeVisiteur, comptesDeTest, creerBase, type ComptesDeTest } from "./outils/base";
import { outilsEssais } from "./outils/essais";

// Lot H, avis (H1-H2) : je ne peux noter que l'autre personne d'une demande acceptée, une seule fois, de 1 à 5, avec
// 300 caractères au plus. Ni me noter moi-même, ni modifier ou supprimer l'avis d'un autre (règle d'or 2). Avis
// affichés sur le profil public. Aucun avis n'est jamais créé par un script, sauf les avis « exemple » entre profils
// d'exemple de la migration du site vivant (17/12, accord de Tom), qui partent avec eux au lot J1.
let base: PGlite;
let c: ComptesDeTest;
const { essayer, lignes, publier, demander, repondre, miseEnRelation } = outilsEssais(() => base);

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

async function noter(qui: string, demande: string, note: number, commentaire: string | null = "Super échange, merci !") {
  await commeCompte(base, qui);
  return essayer("insert into public.avis (demande, note, commentaire) values ($1, $2, $3) returning id, cible", [demande, note, commentaire]);
}

describe("H1 : laisser un avis", () => {
  test("après l'accord, Léa note Sam et Sam note Léa ; la cible est l'autre personne, posée par la base", async () => {
    const { demande } = await miseEnRelation(c);
    const a = await noter(c.lea, demande, 5);
    expect(a.refuse).toBe(false);
    expect(a.rows[0].cible).toBe(c.sam);
    const b = await noter(c.sam, demande, 4, null);
    expect(b.refuse).toBe(false);
    expect(b.rows[0].cible).toBe(c.lea);
  });

  test("une seule fois par demande", async () => {
    const { demande } = await miseEnRelation(c);
    expect((await noter(c.lea, demande, 5)).refuse).toBe(false);
    expect((await noter(c.lea, demande, 1)).refuse).toBe(true);
  });

  test("pas avant l'accord, ni après un refus", async () => {
    const annonce = await publier(c.sam);
    const demande = await demander(c.lea, annonce);
    expect((await noter(c.lea, demande, 5)).refuse).toBe(true);
    expect((await noter(c.sam, demande, 5)).refuse).toBe(true);
    await repondre(c.sam, demande, "refusee");
    expect((await noter(c.lea, demande, 5)).refuse).toBe(true);
  });

  test("note de 1 à 5 (entière), commentaire de 300 caractères au plus, sans coordonnées ni caractères de contrôle", async () => {
    const { demande } = await miseEnRelation(c);
    for (const note of [0, 6, -1]) expect((await noter(c.lea, demande, note)).refuse, String(note)).toBe(true);
    await commeCompte(base, c.lea);
    // Comme par l'API : la note arrive en texte, « 4.5 » n'est pas un entier
    expect((await essayer("insert into public.avis (demande, note) values ($1, $2)", [demande, 4.5])).refuse).toBe(true);
    expect((await noter(c.lea, demande, 5, "a".repeat(301))).refuse).toBe(true);
    expect((await noter(c.lea, demande, 5, "Appelle-le au 06 12 34 56 78")).refuse).toBe(true);
    expect((await noter(c.lea, demande, 5, "Top\u0000")).refuse).toBe(true);
    expect((await noter(c.lea, demande, 5, "📸".repeat(300))).refuse).toBe(false);
  });

  test("Intrus ne peut pas noter une demande qui n'est pas la sienne ; un visiteur ne peut rien noter", async () => {
    const { demande } = await miseEnRelation(c);
    expect((await noter(c.intrus, demande, 1)).refuse).toBe(true);
    await commeVisiteur(base);
    expect((await essayer("insert into public.avis (demande, note) values ($1, 1)", [demande])).refuse).toBe(true);
  });

  test("on n'écrit ni la cible, ni l'auteur, ni la date à la place de la base", async () => {
    const { demande } = await miseEnRelation(c);
    await commeCompte(base, c.lea);
    expect((await essayer("insert into public.avis (demande, note, cible) values ($1, 1, $2)", [demande, c.intrus])).refuse).toBe(true);
    expect((await essayer("insert into public.avis (demande, note, auteur) values ($1, 1, $2)", [demande, c.sam])).refuse).toBe(true);
    expect((await essayer("insert into public.avis (demande, note, cree_le) values ($1, 1, '2020-01-01')", [demande])).refuse).toBe(true);
  });
});

describe("H2 : ni se noter, ni toucher l'avis d'un autre", () => {
  test("on ne peut pas se noter soi-même (la cible est toujours l'autre personne)", async () => {
    const { demande } = await miseEnRelation(c);
    const r = await noter(c.sam, demande, 5);
    expect(r.rows[0].cible).not.toBe(c.sam);
    await commeAdministrateur(base);
    const regles = await lignes("select pg_get_constraintdef(oid) as d from pg_constraint where conrelid = 'public.avis'::regclass and contype = 'c'");
    expect(regles.some((r) => /auteur <> cible/.test(String(r.d)))).toBe(true);
  });

  test("règle d'or 2 : personne ne modifie ni ne supprime un avis, pas même la cible ou Intrus", async () => {
    const { demande } = await miseEnRelation(c);
    const id = (await noter(c.lea, demande, 2, "Pas venu au rendez-vous.")).rows[0].id;
    for (const qui of [c.sam, c.intrus, c.lea]) {
      await commeCompte(base, qui);
      expect((await essayer("update public.avis set note = 5 where id = $1", [id])).lignes, qui).toBe(0);
      expect((await essayer("delete from public.avis where id = $1", [id])).lignes, qui).toBe(0);
    }
    await commeAdministrateur(base);
    expect(await lignes("select note from public.avis where id = $1", [id])).toEqual([{ note: 2 }]);
  });

  test("lecture directe de la table : l'auteur et la cible seulement ; Intrus 0 ligne", async () => {
    const { demande } = await miseEnRelation(c);
    await noter(c.lea, demande, 5);
    for (const [qui, n] of [[c.lea, 1], [c.sam, 1], [c.intrus, 0]] as const) {
      await commeCompte(base, qui);
      expect((await lignes("select id from public.avis")).length, qui).toBe(n);
    }
    await commeVisiteur(base);
    expect((await essayer("select * from public.avis")).refuse).toBe(true);
  });
});

describe("Avis sur le profil public", () => {
  test("lisibles par tous, même sans compte : note, commentaire, prénom de l'auteur, date ; jamais d'identifiant de demande", async () => {
    const { demande } = await miseEnRelation(c);
    await noter(c.lea, demande, 5, "Photos superbes, rendues en deux jours.");
    await commeVisiteur(base);
    const r = await lignes("select * from public.avis_publics($1)", [c.sam]);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ note: 5, commentaire: "Photos superbes, rendues en deux jours.", prenom_auteur: "Léa" });
    expect(r[0].exemple).toBe(false);
    expect(Object.keys(r[0]).sort()).toEqual(["commentaire", "cree_le", "exemple", "note", "prenom_auteur"]);
    expect(await lignes("select * from public.avis_publics($1)", [c.intrus])).toEqual([]);
  });

  test("supprimer son compte efface ses avis donnés et reçus", async () => {
    const { demande } = await miseEnRelation(c);
    await noter(c.lea, demande, 5);
    await noter(c.sam, demande, 5);
    await commeCompte(base, c.lea);
    await base.query("select public.supprimer_mon_compte()");
    await commeAdministrateur(base);
    expect(await lignes("select * from public.avis")).toEqual([]);
  });

  test("aucun avis n'est créé par un script, sauf les avis « exemple » de la migration du site vivant ; la table est vide au départ", async () => {
    const dossier = join(__dirname, "../supabase/migrations");
    const avecAvis = readdirSync(dossier).filter((f) => /insert\s+into\s+public\.avis\b/i.test(readFileSync(join(dossier, f), "utf8")));
    expect(avecAvis).toEqual(["20261219120000_site_vivant_complet.sql"]);
    const sql = readFileSync(join(dossier, avecAvis[0]), "utf8");
    for (const insertion of sql.match(/insert\s+into\s+public\.avis\b[^;]*;/gi) ?? []) expect(insertion).toMatch(/\(demande, auteur, note, commentaire, exemple\)[\s\S]*true\),[\s\S]*true\);$/);
    await commeAdministrateur(base);
    expect(await lignes("select count(*)::int as n from public.avis")).toEqual([{ n: 0 }]);
  });

  test("un compte ne peut pas marquer son avis comme « exemple »", async () => {
    const { demande } = await miseEnRelation(c);
    await commeCompte(base, c.lea);
    expect((await essayer("insert into public.avis (demande, note, exemple) values ($1, 5, true)", [demande])).refuse).toBe(true);
  });
});
