// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { creerBase, inscrire } from "./outils/base";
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
    expect(await verifier(email)).toEqual({ error: { http_code: 403, message: "Inscription réservée aux adresses @mail-esd.com et @mail-esp.com." } });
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

describe("migration : la base elle-même refuse tout compte hors de l'école (déclencheur, sans réglage à activer)", () => {
  let b: PGlite;
  const comptes = async () => (await b.query<{ n: number }>("select count(*)::int as n from auth.users")).rows[0].n;

  beforeAll(async () => {
    b = await creerBase();
  });

  test("une adresse de l'école crée le compte et son profil", async () => {
    const avant = await comptes();
    await inscrire(b, "Lea.Martin@Mail-ESD.com", { prenom: "Léa" });
    expect(await comptes()).toBe(avant + 1);
  });

  test.each(["pirate@gmail.com", "lea@mail-esd.com.pirate.fr", "lea@etu.mail-esd.com"])(
    "« %s » ne peut pas créer de compte, même en écrivant directement dans la base",
    async (email) => {
      const avant = await comptes();
      await expect(inscrire(b, email, { prenom: "Pirate" })).rejects.toThrow("Inscription réservée aux adresses @mail-esd.com et @mail-esp.com.");
      expect(await comptes()).toBe(avant);
      expect((await b.query("select count(*)::int as n from public.profils where prenom = 'Pirate'")).rows).toEqual([{ n: 0 }]);
    },
  );

  test("un compte ne peut pas changer son adresse pour une adresse hors de l'école", async () => {
    const id = await inscrire(b, "sam@mail-esd.com", { prenom: "Sam" });
    await expect(b.query("update auth.users set email = 'sam@gmail.com' where id = $1", [id])).rejects.toThrow("Inscription réservée");
    await b.query("update auth.users set email = 'sam.durand@mail-esd.com' where id = $1", [id]);
    expect((await b.query("select email from auth.users where id = $1", [id])).rows).toEqual([{ email: "sam.durand@mail-esd.com" }]);
  });

  test("avec le rôle de Supabase Auth (comme en production), un compte de l'école est créé et un autre refusé", async () => {
    const r = await creerBase();
    // En production, supabase_auth_admin possède auth.users : c'est lui qui crée les comptes et change les adresses
    await r.exec("alter table auth.users owner to supabase_auth_admin; grant usage on schema auth to supabase_auth_admin; set role supabase_auth_admin;");
    await r.query(`insert into auth.users (email, raw_user_meta_data) values ('lea@mail-esd.com', '{"prenom": "Léa"}')`);
    await expect(r.query(`insert into auth.users (email, raw_user_meta_data) values ('pirate@gmail.com', '{"prenom": "Pirate"}')`)).rejects.toThrow("Inscription réservée");
    await r.query("update auth.users set email = 'lea.m@mail-esd.com' where email = 'lea@mail-esd.com'");
    await r.exec("reset role");
    expect((await r.query("select u.email, p.prenom from auth.users u join public.profils p on p.id = u.id")).rows).toEqual([{ email: "lea.m@mail-esd.com", prenom: "Léa" }]);
  });

  test("le nettoyage supprime les comptes d'essai non confirmés hors de l'école, et rien d'autre", async () => {
    const n = await creerBase();
    // Comptes créés avant la règle (le déclencheur est suspendu le temps de les écrire)
    await n.exec("alter table auth.users disable trigger refuser_adresse_hors_ecole");
    await n.query(
      `insert into auth.users (email, email_confirmed_at, raw_user_meta_data) values
        ('tom@mail-esd.com', now(), '{"prenom": "Tom"}'),
        ('essai@gmail.com', null, '{"prenom": "Tom"}'),
        ('lea@mail-esd.com', null, '{"prenom": "Léa"}')`,
    );
    await n.exec("alter table auth.users enable trigger refuser_adresse_hors_ecole");
    const dossier = join(__dirname, "../supabase/migrations");
    const nettoyage = readdirSync(dossier).find((f) => f.endsWith("_comptes_hors_ecole.sql"));
    expect(nettoyage).toBeDefined();
    await n.exec(readFileSync(join(dossier, nettoyage!), "utf8"));
    const { rows } = await n.query<{ email: string; prenom: string }>(
      "select u.email, p.prenom from auth.users u join public.profils p on p.id = u.id order by u.email",
    );
    expect(rows).toEqual([
      { email: "lea@mail-esd.com", prenom: "Léa" },
      { email: "tom@mail-esd.com", prenom: "Tom" },
    ]);
    expect((await n.query("select count(*)::int as n from public.profils")).rows).toEqual([{ n: 2 }]);
  });
});
