// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, commeCompte, commeVisiteur, comptesDeTest, creerBase, inscrire, lireMigration, type ComptesDeTest } from "./outils/base";
import { outilsEssais } from "./outils/essais";

// Lot G, photos (G5-G6) : la photo d'une annonce est rangée dans le seau privé « photos-annonces » de Supabase
// Storage, dans le dossier de l'annonce (la table des annonces ne change pas). Règle d'or 2 : seul l'auteur dépose
// ou retire la photo de son annonce ; Intrus échoue sur la photo de Sam. La photo n'est lisible que si l'annonce
// l'est. La base de test n'a pas Supabase Storage : on en pose ici le minimum (seaux, objets avec RLS), comme
// Supabase, avant de jouer toutes les migrations.
const STOCKAGE = "20261215120100_stockage_photos.sql";
const SOCLE_STOCKAGE = `
  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets(id),
    name text,
    owner uuid,
    metadata jsonb,
    created_at timestamptz default now(),
    unique (bucket_id, name)
  );
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated;
  grant select, insert, update, delete on storage.objects to anon, authenticated;
  grant select on storage.buckets to anon, authenticated;
`;

let base: PGlite;
let c: ComptesDeTest;
let moderateur: string;
const { essayer, lignes, publier } = outilsEssais(() => base);
const NOM = "0b9e5f4a-7d1c-4e2b-8a3f-665544332211";
const AUTRE_NOM = "1b9e5f4a-7d1c-4e2b-8a3f-665544332211";

beforeAll(async () => {
  base = await creerBase({ avant: SOCLE_STOCKAGE });
  c = await comptesDeTest(base);
  await commeAdministrateur(base);
  moderateur = await inscrire(base, "modo.test@mail-esd.com", { prenom: "Modo", campus: "paris" });
  await base.query("insert into prive.moderateurs (compte) values ($1)", [moderateur]);
}, 60_000);

beforeEach(async () => {
  await commeAdministrateur(base);
  await base.exec("begin");
});

afterEach(async () => {
  await base.exec("rollback");
});

async function deposer(qui: string, nom: string, owner = qui) {
  await commeCompte(base, qui);
  return essayer("insert into storage.objects (bucket_id, name, owner) values ('photos-annonces', $1, $2) returning id", [nom, owner]);
}

// Sam publie et dépose la photo de son annonce
async function annonceAvecPhoto() {
  const annonce = await publier(c.sam);
  const chemin = `${annonce}/${NOM}.jpg`;
  expect((await deposer(c.sam, chemin)).refuse).toBe(false);
  return { annonce, chemin };
}

const lire = async (chemin: string) => (await essayer("select name from storage.objects where name = $1", [chemin])).rows.length;

describe("Le seau des photos", () => {
  test("privé, 2 Mo au plus, JPEG, PNG et WebP seulement, RLS activée, aucune règle « using (true) »", async () => {
    expect(await lignes("select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'photos-annonces'")).toEqual([
      { public: false, file_size_limit: 2097152, allowed_mime_types: ["image/jpeg", "image/png", "image/webp"] },
    ]);
    expect((await lignes("select relrowsecurity from pg_class where oid = 'storage.objects'::regclass"))[0].relrowsecurity).toBe(true);
    expect(await lignes("select policyname from pg_policies where schemaname = 'storage' and (qual = 'true' or with_check = 'true')")).toEqual([]);
    expect(lireMigration(STOCKAGE)).not.toMatch(/using\s*\(\s*true\s*\)/i);
  });

  test("la table des annonces ne change pas : aucune colonne de photo", async () => {
    expect(await lignes("select column_name from information_schema.columns where table_schema = 'public' and table_name = 'annonces' and column_name like '%photo%'")).toEqual([]);
  });
});

describe("G6 : règle d'or 2 sur les photos", () => {
  test("Sam dépose la photo de son annonce ; Intrus ne peut rien déposer dans le dossier de Sam", async () => {
    const annonce = await publier(c.sam);
    expect((await deposer(c.intrus, `${annonce}/${NOM}.jpg`)).refuse).toBe(true);
    expect((await deposer(c.intrus, `${annonce}/${NOM}.jpg`, c.sam)).refuse).toBe(true);
    expect((await deposer(c.sam, `${annonce}/${NOM}.jpg`)).refuse).toBe(false);
  });

  test("hors du format attendu (autre dossier, autre extension, chemin détourné) : refusé", async () => {
    const annonce = await publier(c.sam);
    for (const nom of [`${annonce}/${NOM}.pdf`, `${annonce}/photo.jpg`, `${NOM}.jpg`, `${annonce}/../${NOM}.jpg`, `${annonce}/${NOM}.jpg/x.jpg`, `${annonce.toUpperCase()}/${NOM}.jpg`]) {
      expect((await deposer(c.sam, nom)).refuse, nom).toBe(true);
    }
  });

  test("Intrus ne peut ni retirer, ni renommer, ni écraser la photo de Sam", async () => {
    const { annonce, chemin } = await annonceAvecPhoto();
    await commeCompte(base, c.intrus);
    expect((await essayer("delete from storage.objects where name = $1", [chemin])).lignes).toBe(0);
    expect((await essayer("update storage.objects set name = $1 where name = $2", [`${annonce}/${NOM}.png`, chemin])).lignes).toBe(0);
    expect((await essayer("update storage.objects set metadata = '{}'::jsonb where name = $1", [chemin])).lignes).toBe(0);
    await commeAdministrateur(base);
    expect(await lignes("select name, owner from storage.objects where name = $1", [chemin])).toEqual([{ name: chemin, owner: c.sam }]);
  });

  test("Intrus ne peut pas déposer une photo dans le dossier d'une annonce de Sam depuis son compte, même close", async () => {
    const annonce = await publier(c.sam);
    await commeCompte(base, c.sam);
    await base.query("update public.annonces set statut = 'pourvue' where id = $1", [annonce]);
    expect((await deposer(c.intrus, `${annonce}/${NOM}.webp`)).refuse).toBe(true);
  });

  test("Sam retire sa photo ; personne ne modifie un fichier déposé (une nouvelle photo est un nouveau fichier)", async () => {
    const { annonce, chemin } = await annonceAvecPhoto();
    await commeCompte(base, c.sam);
    expect((await essayer("update storage.objects set metadata = '{}'::jsonb where name = $1", [chemin])).lignes).toBe(0);
    expect((await deposer(c.sam, `${annonce}/${AUTRE_NOM}.png`)).refuse).toBe(false);
    await commeCompte(base, c.sam);
    expect((await essayer("delete from storage.objects where name = $1", [chemin])).lignes).toBe(1);
  });

  test("annonce masquée : l'auteur ne peut plus déposer de photo ; le modérateur peut la retirer", async () => {
    const { annonce, chemin } = await annonceAvecPhoto();
    await commeAdministrateur(base);
    await base.query("update public.annonces set statut = 'masquee' where id = $1", [annonce]);
    expect((await deposer(c.sam, `${annonce}/${AUTRE_NOM}.jpg`)).refuse).toBe(true);
    await commeCompte(base, c.intrus);
    expect((await essayer("delete from storage.objects where name = $1", [chemin])).lignes).toBe(0);
    await commeCompte(base, moderateur);
    expect(await lire(chemin)).toBe(1);
    expect((await essayer("delete from storage.objects where name = $1", [chemin])).lignes).toBe(1);
  });
});

describe("Lecture des photos", () => {
  test("lisible si l'annonce l'est : visiteur et compte du campus ; plus une fois l'annonce close (sauf l'auteur)", async () => {
    const { annonce, chemin } = await annonceAvecPhoto();
    await commeVisiteur(base);
    expect(await lire(chemin)).toBe(1);
    await commeCompte(base, c.intrus);
    expect(await lire(chemin)).toBe(1);
    await commeCompte(base, c.sam);
    await base.query("update public.annonces set statut = 'pourvue' where id = $1", [annonce]);
    expect(await lire(chemin)).toBe(1);
    await commeCompte(base, c.intrus);
    expect(await lire(chemin)).toBe(0);
    await commeVisiteur(base);
    expect(await lire(chemin)).toBe(0);
  });

  test("autre campus : la photo d'une annonce de Paris n'est pas lisible depuis Lyon", async () => {
    const { chemin } = await annonceAvecPhoto();
    await commeAdministrateur(base);
    const lyon = await inscrire(base, "lyon.test@mail-esd.com", { prenom: "Lyo", campus: "lyon" });
    await commeCompte(base, lyon);
    expect(await lire(chemin)).toBe(0);
  });

  test("une fois l'annonce supprimée, le fichier oublié n'est plus lisible par personne", async () => {
    const { annonce, chemin } = await annonceAvecPhoto();
    await commeCompte(base, c.sam);
    await base.query("delete from public.annonces where id = $1", [annonce]);
    for (const qui of [c.sam, c.intrus]) {
      await commeCompte(base, qui);
      expect(await lire(chemin)).toBe(0);
    }
    await commeVisiteur(base);
    expect(await lire(chemin)).toBe(0);
  });

  test("un autre seau n'est pas ouvert par ces règles", async () => {
    await commeAdministrateur(base);
    await base.query("insert into storage.buckets (id, name) values ('autre', 'autre')");
    await commeCompte(base, c.sam);
    expect((await essayer("insert into storage.objects (bucket_id, name, owner) values ('autre', 'x.jpg', $1)", [c.sam])).refuse).toBe(true);
  });
});

describe("Sans Supabase Storage (base de test des autres essais)", () => {
  test("la migration du stockage ne fait rien et ne casse rien", async () => {
    const autre = await creerBase();
    expect((await autre.query("select to_regclass('storage.objects') as t")).rows).toEqual([{ t: null }]);
    await autre.close();
  });
});
