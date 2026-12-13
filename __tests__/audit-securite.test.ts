// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, commeCompte, commeVisiteur, comptesDeTest, creerBase, type ComptesDeTest } from "./outils/base";
import { outilsEssais } from "./outils/essais";

// Lot E : audit de sécurité de toute la base (E1, E2). Ce test parcourt le catalogue : chaque nouvelle table ou
// fonction est donc auditée d'office, sans qu'on pense à l'ajouter ici. Les exceptions sont listées et justifiées
// (DECISIONS.md, FAILLES.md) : en ajouter une est un choix conscient, relu.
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

// Les seules règles « using (true) » permises (fiche, « Partout ») : le profil public (prénom, compétences)
const USING_TRUE_PERMISES = ["profils / Profils publics lisibles par tous"];

// Fonctions « security definer » qu'un compte connecté peut appeler par l'API : chacune filtre elle-même sur le
// compte connecté (auth.uid()) ou vérifie un droit, prouvé par son test avec Intrus.
const DEFINER_POUR_LES_COMPTES = new Set([
  "consommer_ia", // compteur des IA du compte connecté (D3)
  "mes_demandes", // demandes du compte connecté (C3)
  "mon_campus", // campus du compte connecté
  "reste_ia", // reste du jour du compte connecté
  "supprimer_mon_compte", // supprime le seul compte connecté (C7)
  "messages_non_lus", // F3 : messages non lus du compte connecté
  "suis_moderateur", // F6 : le compte connecté est-il modérateur ?
  "annonces_signalees", // F6 : refusée par la base à tout autre que le modérateur
  "moderer_annonce", // F6 : refusée par la base à tout autre que le modérateur
  "candidats_suggestion", // G1 : réservée à l'auteur de l'annonce « Besoin »
  "mes_invitations", // G4 : invitations reçues par le compte connecté
  "avis_publics", // H2 : avis reçus par un profil (données publiques du profil)
  "mes_avis_a_donner", // H1 : avis que le compte connecté peut encore laisser
]);

// Fonctions « security definer » qu'un visiteur peut appeler : données publiques seulement
const DEFINER_POUR_LES_VISITEURS = new Set(["avis_publics"]);

describe("E1 : RLS et droits, sur chaque table de l'API", () => {
  test("chaque table du schéma public a la RLS activée", async () => {
    const sans = await lignes("select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity");
    expect(sans).toEqual([]);
  });

  test("aucune règle « using (true) » hors du profil public (exception documentée)", async () => {
    const regles = await lignes("select tablename || ' / ' || policyname as r from pg_policies where schemaname in ('public', 'storage') and (qual = 'true' or with_check = 'true') order by 1");
    expect(regles.map((r) => r.r)).toEqual(USING_TRUE_PERMISES);
  });

  test("un visiteur ne peut rien écrire, nulle part", async () => {
    const tables = await lignes("select tablename from pg_tables where schemaname = 'public'");
    for (const { tablename } of tables) {
      for (const droit of ["INSERT", "UPDATE", "DELETE", "TRUNCATE"]) {
        expect((await lignes(`select has_table_privilege('anon', 'public.${tablename}', '${droit}') as d`))[0].d, `${tablename} ${droit}`).toBe(false);
      }
    }
  });

  test("un visiteur ne lit que les annonces ouvertes et les profils publics", async () => {
    const tables = await lignes("select tablename from pg_tables where schemaname = 'public' order by 1");
    const lisibles = [];
    for (const { tablename } of tables) if ((await lignes(`select has_table_privilege('anon', 'public.${tablename}', 'SELECT') as d`))[0].d) lisibles.push(tablename);
    expect(lisibles).toEqual(["annonces", "profils"]);
  });

  test("aucun compte ne peut vider une table (TRUNCATE) ni créer de déclencheur", async () => {
    const tables = await lignes("select tablename from pg_tables where schemaname = 'public'");
    for (const { tablename } of tables) {
      for (const droit of ["TRUNCATE", "TRIGGER", "REFERENCES"]) {
        expect((await lignes(`select has_table_privilege('authenticated', 'public.${tablename}', '${droit}') as d`))[0].d, `${tablename} ${droit}`).toBe(false);
      }
    }
  });

  test("les fonctions « security definer » appelables par l'API sont toutes connues et justifiées", async () => {
    const definer = await lignes(
      `select p.proname, has_function_privilege('anon', p.oid, 'EXECUTE') as anon, has_function_privilege('authenticated', p.oid, 'EXECUTE') as compte
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.prosecdef order by 1`,
    );
    for (const f of definer) {
      if (f.compte) expect(DEFINER_POUR_LES_COMPTES.has(String(f.proname)), `${f.proname} appelable par un compte`).toBe(true);
      if (f.anon) expect(DEFINER_POUR_LES_VISITEURS.has(String(f.proname)), `${f.proname} appelable par un visiteur`).toBe(true);
    }
  });

  test("chaque fonction de public et de prive fixe son search_path (pas de détournement par un schéma piège)", async () => {
    const sans = await lignes(
      `select n.nspname || '.' || p.proname as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'prive') and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')`,
    );
    expect(sans).toEqual([]);
  });

  test("la vérification « contact accepté » n'est plus appelable par l'API (rangée dans le schéma privé)", async () => {
    expect(await lignes("select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'contact_accepte'")).toHaveLength(0);
    expect(await lignes("select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'prive' and p.proname = 'contact_accepte'")).toHaveLength(1);
    // Le schéma privé n'est pas exposé par l'API (PostgREST n'expose que public) et un visiteur n'y entre pas
    expect((await lignes("select has_schema_privilege('anon', 'prive', 'USAGE') as u"))[0].u).toBe(false);
  });
});

describe("E2 : attaques depuis Intrus (requêtes directes)", () => {
  test("coordonnées : Intrus ne lit ni celles de Sam ni celles de Léa, même après leur accord", async () => {
    await miseEnRelation(c);
    await commeCompte(base, c.intrus);
    expect(await lignes("select * from public.coordonnees where id <> $1", [c.intrus])).toHaveLength(0);
    expect(await lignes("select * from public.preferences where id <> $1", [c.intrus])).toHaveLength(0);
    expect(await lignes("select * from public.usages_ia where compte <> $1", [c.intrus])).toHaveLength(0);
  });

  test("demandes : Intrus lit 0 ligne, ne répond pas à la place de Sam, n'écrit pas au nom de Léa", async () => {
    const annonce = await publier(c.sam);
    const demande = await demander(c.lea, annonce);
    await commeCompte(base, c.intrus);
    expect(await lignes("select * from public.demandes")).toHaveLength(0);
    expect(await lignes("select * from public.mes_demandes()")).toHaveLength(0);
    expect((await essayer("update public.demandes set statut = 'acceptee' where id = $1", [demande])).lignes).toBe(0);
    expect((await essayer("delete from public.demandes where id = $1", [demande])).lignes).toBe(0);
    expect((await essayer("insert into public.demandes (annonce, message, demandeur) values ($1, 'Coucou', $2)", [annonce, c.lea])).refuse).toBe(true);
  });

  test("annonces et profil : Intrus ne modifie, ne clôt, ne masque ni ne supprime rien de Sam", async () => {
    const annonce = await publier(c.sam);
    await commeCompte(base, c.intrus);
    expect((await essayer("update public.annonces set titre = 'Piraté !' where id = $1", [annonce])).lignes).toBe(0);
    expect((await essayer("update public.annonces set statut = 'pourvue' where id = $1", [annonce])).lignes).toBe(0);
    expect((await essayer("update public.annonces set statut = 'masquee' where id = $1", [annonce])).lignes).toBe(0);
    expect((await essayer("delete from public.annonces where id = $1", [annonce])).lignes).toBe(0);
    expect((await essayer("update public.profils set competences = '{Pirate}' where id = $1", [c.sam])).lignes).toBe(0);
    expect((await essayer("update public.profils set prenom = 'Pirate' where id = $1", [c.intrus])).refuse).toBe(true);
    expect((await essayer("insert into public.usages_ia (compte, usage, jour, nombre) values ($1, 'cv', current_date, 1)", [c.intrus])).refuse).toBe(true);
  });

  test("Intrus ne se fabrique pas d'annonce « Exemple » ni au nom de Sam", async () => {
    await commeCompte(base, c.intrus);
    expect((await essayer("insert into public.annonces (type, categorie, titre, description, exemple) values ('propose', 'photo', 'Fausse annonce', 'Une annonce qui se fait passer pour un exemple.', true)")).refuse).toBe(true);
    expect((await essayer("insert into public.annonces (type, categorie, titre, description, auteur) values ('propose', 'photo', 'Fausse annonce', 'Une annonce publiée au nom de quelqu’un d’autre.', $1)", [c.sam])).refuse).toBe(true);
  });

  test("un visiteur sans compte ne lit aucune demande, coordonnée ou préférence, et ne peut appeler aucune action", async () => {
    const { demande } = await miseEnRelation(c);
    await commeVisiteur(base);
    for (const sql of ["select * from public.demandes", "select * from public.coordonnees", "select * from public.preferences", "select public.mes_demandes()", "select public.supprimer_mon_compte()", "select public.consommer_ia('cv')"]) {
      const r = await essayer(sql);
      expect(r.refuse || r.lignes === 0, sql).toBe(true);
    }
    expect(demande).toBeTruthy();
  });

  test("après un refus, Léa ne voit toujours pas les coordonnées de Sam", async () => {
    const annonce = await publier(c.sam);
    const demande = await demander(c.lea, annonce);
    await repondre(c.sam, demande, "refusee");
    await commeCompte(base, c.lea);
    expect(await lignes("select * from public.coordonnees where id = $1", [c.sam])).toHaveLength(0);
  });
});
