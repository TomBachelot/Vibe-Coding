// @vitest-environment node
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, commeCompte, creerBase, inscrire, lireMigration } from "./outils/base";

// Grand nettoyage (17/12, accord de Tom) : la migration efface le compte d'essai « Mat » et tout ce qui en dépend,
// et rien d'autre. Un autre compte prénommé Mat, ou un autre compte qui aurait cet identifiant sous un autre
// prénom, n'est pas touché.
const MIGRATION = "20261220120000_retrait_compte_essai.sql";
const ESSAI = "6f1206fe-ca5f-41ce-be5e-6196606eeea9";
let base: PGlite;
let autreMat: string;
let tom: string;

async function compter(requete: string, valeurs: unknown[] = []) {
  const { rows } = await base.query<{ n: number }>(`select count(*)::int as n from ${requete}`, valeurs);
  return rows[0].n;
}

async function publier(auteur: string, titre: string) {
  await commeCompte(base, auteur);
  await base.query("insert into public.annonces (type, categorie, titre, description) values ('propose', 'photo', $1, 'Une annonce pour vérifier le nettoyage.')", [titre]);
  await commeAdministrateur(base);
}

beforeAll(async () => {
  base = await creerBase({ sauf: MIGRATION });
  await commeAdministrateur(base);
  await base.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, 'essai.mat@mail-esd.com', $2)", [ESSAI, JSON.stringify({ prenom: "Mat", campus: "bordeaux" })]);
  autreMat = await inscrire(base, "un.autre.mat@mail-esd.com", { prenom: "Mat", campus: "bordeaux" });
  tom = await inscrire(base, "tom@mail-esd.com", { prenom: "Tom", campus: "bordeaux" });
  await base.query("update auth.users set email_confirmed_at = now()");
  await publier(ESSAI, "Annonce du compte d'essai");
  await publier(autreMat, "Annonce d'un autre Mat");
  await publier(tom, "Annonce de Tom");
  await base.exec(lireMigration(MIGRATION));
}, 60_000);

describe("retrait du compte d'essai", () => {
  test("le compte d'essai, son profil, ses coordonnées, ses préférences et son annonce disparaissent", async () => {
    expect(await compter("auth.users where id = $1", [ESSAI])).toBe(0);
    expect(await compter("public.profils where id = $1", [ESSAI])).toBe(0);
    expect(await compter("public.coordonnees where id = $1", [ESSAI])).toBe(0);
    expect(await compter("public.preferences where id = $1", [ESSAI])).toBe(0);
    expect(await compter("public.annonces where auteur = $1", [ESSAI])).toBe(0);
  });

  test("un autre compte prénommé Mat et les autres comptes restent, avec leurs annonces", async () => {
    expect(await compter("auth.users where id = any($1::uuid[])", [[autreMat, tom]])).toBe(2);
    expect(await compter("public.annonces where auteur = any($1::uuid[])", [[autreMat, tom]])).toBe(2);
  });

  test("le même identifiant sous un autre prénom n'est pas touché", async () => {
    const b = await creerBase({ sauf: MIGRATION });
    await commeAdministrateur(b);
    await b.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, 'quelquun@mail-esd.com', $2)", [ESSAI, JSON.stringify({ prenom: "Noé", campus: "lyon" })]);
    await b.exec(lireMigration(MIGRATION));
    const { rows } = await b.query<{ n: number }>("select count(*)::int as n from auth.users where id = $1", [ESSAI]);
    expect(rows[0].n).toBe(1);
  }, 60_000);

  test("rejouée, elle ne change rien", async () => {
    await base.exec(lireMigration(MIGRATION));
    expect(await compter("auth.users")).toBe(2);
  });

  test("aucune adresse email n'est écrite dans la migration", () => {
    expect(lireMigration(MIGRATION)).not.toMatch(/@/);
  });
});
