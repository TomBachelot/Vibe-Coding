// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { creerBase } from "./outils/base";
import { DOMAINE_ECOLE } from "../src/lib/inscription";

// Inscription réservée aux élèves : le crochet « Before User Created » de Supabase Auth appelle cette fonction
// juste avant de créer un compte. Elle refuse toute adresse hors de l'école, même envoyée directement à Supabase.
let base: PGlite;

beforeAll(async () => {
  base = await creerBase();
});

async function verifier(email: unknown) {
  const evenement = { metadata: { name: "before-user-created" }, user: { email } };
  const { rows } = await base.query<{ r: { error?: { http_code: number; message: string } } }>(
    "select public.verifier_adresse_ecole($1::jsonb) as r",
    [JSON.stringify(evenement)],
  );
  return rows[0].r;
}

describe("migration : inscription réservée aux adresses de l'école (base de données)", () => {
  test.each(["lea@mail-esd.com", "Lea.Martin@Mail-ESD.com", "  sam@mail-esd.com  "])("« %s » est acceptée", async (email) => {
    expect(await verifier(email)).toEqual({});
  });

  test.each([
    "lea@gmail.com",
    "lea@mail-esd.fr",
    "lea@etu.mail-esd.com",
    "lea@mail-esd.com.pirate.fr",
    "lea@pirate-mail-esd.com",
    "lea@mailxesd.com",
    "lea@mail-esd.com@gmail.com",
    "@mail-esd.com",
    "lea @mail-esd.com",
    "",
  ])("« %s » est refusée, avec un message et le code 403", async (email) => {
    expect(await verifier(email)).toEqual({ error: { http_code: 403, message: "Inscription réservée aux adresses @mail-esd.com." } });
  });

  test("sans adresse du tout (autre moyen d'inscription), le compte est refusé", async () => {
    expect((await verifier(null)).error?.http_code).toBe(403);
  });

  test("seul Supabase Auth peut appeler la fonction : ni les visiteurs ni les comptes, par l'API", async () => {
    const { rows } = await base.query<{ role: string; peut: boolean }>(
      `select r as role, has_function_privilege(r, 'public.verifier_adresse_ecole(jsonb)', 'execute') as peut
       from unnest(array['anon', 'authenticated', 'supabase_auth_admin']) as r`,
    );
    expect(Object.fromEntries(rows.map((l) => [l.role, l.peut]))).toEqual({ anon: false, authenticated: false, supabase_auth_admin: true });
  });

  test("la fonction est protégée contre un détournement du chemin de recherche (search_path vide)", async () => {
    const { rows } = await base.query<{ config: string[] }>("select proconfig as config from pg_proc where proname = 'verifier_adresse_ecole'");
    expect(rows[0].config).toContain('search_path=""');
  });

  test("la base et le formulaire utilisent le même domaine d'école", () => {
    const dossier = join(__dirname, "../supabase/migrations");
    const migration = readdirSync(dossier).find((f) => f.endsWith("_inscription_ecole.sql"));
    expect(migration).toBeDefined();
    const sql = readFileSync(join(dossier, migration!), "utf8");
    expect(sql).toContain(`@${DOMAINE_ECOLE.replace(".", "\\.")}$`);
    expect(sql).toContain(`'Inscription réservée aux adresses @${DOMAINE_ECOLE}.'`);
  });
});
