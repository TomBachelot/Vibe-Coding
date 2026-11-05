// Base de test : PostgreSQL complet (PGlite), avec le minimum de Supabase, puis toutes les migrations du
// projet dans l'ordre. Permet de vérifier la RLS et les déclencheurs avant qu'une migration parte en production.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const dossierMigrations = join(__dirname, "../../supabase/migrations");

// Comme Supabase : les rôles de l'API et celui de Supabase Auth (supabase_auth_admin), le schéma auth, auth.uid(), et les droits donnés par défaut sur toute
// nouvelle table de public (une migration doit donc retirer elle-même ce qu'elle ne veut pas autoriser).
const SOCLE_SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create role supabase_auth_admin nologin;
  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    email_confirmed_at timestamptz,
    raw_user_meta_data jsonb default '{}'::jsonb
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema public to anon, authenticated, service_role;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

export async function creerBase() {
  const base = new PGlite();
  await base.exec(SOCLE_SUPABASE);
  for (const fichier of readdirSync(dossierMigrations).filter((f) => f.endsWith(".sql")).sort()) {
    await base.exec(readFileSync(join(dossierMigrations, fichier), "utf8"));
  }
  return base;
}

// Inscription telle que Supabase Auth la fait : une ligne dans auth.users, avec les données du formulaire
export async function inscrire(base: PGlite, email: string, donnees: Record<string, unknown>) {
  const { rows } = await base.query<{ id: string }>("insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id", [email, JSON.stringify(donnees)]);
  return rows[0].id;
}

// Agir comme un visiteur sans compte (anon) ou comme un compte connecté (authenticated)
export async function commeVisiteur(base: PGlite) {
  await base.exec("reset role; select set_config('request.jwt.claim.sub', '', false); set role anon;");
}

export async function commeCompte(base: PGlite, id: string) {
  await base.exec(`reset role; select set_config('request.jwt.claim.sub', '${id}', false); set role authenticated;`);
}

export async function commeAdministrateur(base: PGlite) {
  await base.exec("reset role; select set_config('request.jwt.claim.sub', '', false);");
}

// Comptes de test (A8) : Sam (propose), Léa (cherche) et Intrus (essaie de lire ce qui ne le regarde pas).
// Simulés ici seulement, jamais en production : inscrits comme par l'appli (le prénom crée le profil) puis
// activés, comme après le clic sur le lien de l'email. Adresses fictives de l'école, propres à la base de test.
// Tous trois au campus de Paris (choisi à l'inscription depuis le 05/11) : Intrus est donc du même campus que
// Sam et Léa, le cas le plus dur pour les règles d'or.
export type ComptesDeTest = { sam: string; lea: string; intrus: string };

export async function comptesDeTest(base: PGlite): Promise<ComptesDeTest> {
  await commeAdministrateur(base);
  const sam = await inscrire(base, "sam.test@mail-esd.com", { prenom: "Sam", campus: "paris" });
  const lea = await inscrire(base, "lea.test@mail-esd.com", { prenom: "Léa", campus: "paris" });
  const intrus = await inscrire(base, "intrus.test@mail-esd.com", { prenom: "Intrus", campus: "paris" });
  await base.query("update auth.users set email_confirmed_at = now() where id = any($1::uuid[])", [[sam, lea, intrus]]);
  return { sam, lea, intrus };
}
