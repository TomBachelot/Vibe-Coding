// @vitest-environment node
import { beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeCompte, commeVisiteur, comptesDeTest, creerBase, type ComptesDeTest } from "./outils/base";

// A8 : les comptes de test Sam (propose), Léa (cherche) et Intrus (essaie de lire ce qui ne le regarde pas)
// sont simulés dans la base de test, jamais créés en production. Chaque test des règles d'or part d'eux.
let base: PGlite;
let comptes: ComptesDeTest;

beforeEach(async () => {
  base = await creerBase();
  comptes = await comptesDeTest(base);
});

async function essayer(sql: string) {
  try {
    const r = await base.query(sql);
    return { refuse: false, lignes: r.affectedRows ?? r.rows.length };
  } catch {
    return { refuse: true, lignes: 0 };
  }
}

describe("comptes de test Sam, Léa et Intrus (simulés)", () => {
  test("trois comptes distincts, activés, en @mail-esd.com, créés comme par l'inscription", async () => {
    const ids = [comptes.sam, comptes.lea, comptes.intrus];
    expect(new Set(ids).size).toBe(3);
    const { rows } = await base.query<{ id: string; email: string; actif: boolean }>("select id, email, email_confirmed_at is not null as actif from auth.users order by email");
    expect(rows).toHaveLength(3);
    for (const r of rows) {
      expect(ids).toContain(r.id);
      expect(r.email).toMatch(/@mail-esd\.com$/);
      expect(r.actif).toBe(true);
    }
  });

  test("chacun a son profil public, avec son prénom seul", async () => {
    const { rows } = await base.query<{ id: string; prenom: string }>("select id, prenom from public.profils");
    const prenoms = Object.fromEntries(rows.map((r) => [r.id, r.prenom]));
    expect(prenoms).toEqual({ [comptes.sam]: "Sam", [comptes.lea]: "Léa", [comptes.intrus]: "Intrus" });
  });

  test("Intrus lit les profils publics, mais jamais les adresses des autres", async () => {
    await commeCompte(base, comptes.intrus);
    expect((await base.query("select prenom from public.profils")).rows).toHaveLength(3);
    expect((await essayer("select email from auth.users")).refuse).toBe(true);
    await commeVisiteur(base);
    expect((await essayer("select email from auth.users")).refuse).toBe(true);
  });

  test("Intrus ne peut ni modifier ni supprimer le profil de Sam", async () => {
    await commeCompte(base, comptes.intrus);
    expect((await essayer(`update public.profils set prenom = 'Pirate' where id = '${comptes.sam}'`)).lignes).toBe(0);
    expect((await essayer(`delete from public.profils where id = '${comptes.sam}'`)).lignes).toBe(0);
    await commeCompte(base, comptes.sam);
    expect((await base.query<{ prenom: string }>(`select prenom from public.profils where id = '${comptes.sam}'`)).rows[0].prenom).toBe("Sam");
  });

  test("chaque test repart de zéro : une nouvelle base, les mêmes trois comptes", async () => {
    const autre = await creerBase();
    const autres = await comptesDeTest(autre);
    expect((await autre.query("select count(*)::int as n from auth.users")).rows).toEqual([{ n: 3 }]);
    expect(Object.keys(autres).sort()).toEqual(["intrus", "lea", "sam"]);
  });
});
