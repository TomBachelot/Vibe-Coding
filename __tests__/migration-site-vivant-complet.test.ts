// @vitest-environment node
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, commeVisiteur, creerBase, inscrire, lireMigration } from "./outils/base";

// Site vivant complet (17/12, accord de Tom après alerte) : compétences des 13 profils d'exemple, 7 annonces
// d'exemple de plus à Bordeaux, 13 échanges acceptés entre profils d'exemple avec des avis « exemple », et le
// compte de démo de Léa débarrassé des doublons des répétitions. Aucun vrai compte n'est touché.
const MIGRATION = "20261219120000_site_vivant_complet.sql";
const GARDEE = "5740a537-46cc-4e48-8f88-f4e50bf8ab5c";
const GALA = "Je cherche un photographe pour le gala de mon asso";
const DESCRIPTION = "Notre asso organise son gala en janvier : on cherche quelqu'un pour les photos de la soirée.";
let base: PGlite;
let tom: string;
let mat: string;
let lea: string;
let sam: string;

async function lignes<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return (await base.query<T>(sql, params)).rows;
}

// Une annonce de Léa, fermée après une demande acceptée de Sam et deux messages (dont un « (tour N) »)
async function repetition(id: string | null, tour: string) {
  const [a] = await lignes<{ id: string }>(
    "insert into public.annonces (id, auteur, type, categorie, titre, description) values (coalesce($1::uuid, gen_random_uuid()), $2, 'cherche', 'photo', $3, $4) returning id",
    [id, lea, GALA, DESCRIPTION],
  );
  const [d] = await lignes<{ id: string }>("insert into public.demandes (annonce, demandeur, message) values ($1, $2, 'Bonjour Léa, je fais de la photo.') returning id", [a.id, sam]);
  await base.query("update public.demandes set statut = 'acceptee' where id = $1", [d.id]);
  await base.query("insert into public.messages (demande, expediteur, texte) values ($1, $2, $3), ($1, $4, 'Avec plaisir, à samedi.')", [d.id, lea, `Merci Sam ! (tour ${tour})`, sam]);
  await base.query("update public.annonces set statut = 'pourvue' where id = $1", [a.id]);
  return { annonce: a.id, demande: d.id };
}

beforeAll(async () => {
  base = await creerBase({ sauf: MIGRATION });
  await commeAdministrateur(base);
  // Le 1er compte réel (Tom), puis la simulation du 19/11 rejouée : elle n'agit que s'il y a un compte réel
  tom = await inscrire(base, "tom@mail-esd.com", { prenom: "Tom", campus: "bordeaux" });
  await base.query("update auth.users set email_confirmed_at = now(), created_at = now() - interval '60 days' where id = $1", [tom]);
  await base.exec(lireMigration("20261119120000_simulation_site_vivant.sql"));
  mat = await inscrire(base, "mat@mail-esp.com", { prenom: "Mat", campus: "bordeaux" });
  sam = await inscrire(base, "trokeo-demo-sam@mail-esp.com", { prenom: "Sam", campus: "bordeaux" });
  lea = await inscrire(base, "trokeo-demo-lea@mail-esp.com", { prenom: "Léa", campus: "bordeaux" });
  for (let i = 1; i <= 7; i++) await repetition(null, String(i));
  await repetition(GARDEE, "badge2");
  // Un autre compte avec la même annonce fermée : il ne doit pas bouger
  await base.query("insert into public.annonces (auteur, type, categorie, titre, description, statut) values ($1, 'cherche', 'photo', $2, $3, 'pourvue')", [mat, GALA, DESCRIPTION]);
  await base.exec(lireMigration(MIGRATION));
}, 60_000);

describe("compte de démo de Léa", () => {
  test("il ne reste que l'annonce gardée, avec sa demande acceptée", async () => {
    expect(await lignes("select id from public.annonces where auteur = $1", [lea])).toEqual([{ id: GARDEE }]);
    expect(await lignes("select statut from public.demandes where destinataire = $1", [lea])).toEqual([{ statut: "acceptee" }]);
  });

  test("les messages « (tour N) » sont effacés, les autres restent", async () => {
    expect(await lignes("select m.texte from public.messages m join public.demandes d on d.id = m.demande where d.destinataire = $1", [lea])).toEqual([{ texte: "Avec plaisir, à samedi." }]);
    expect(await lignes("select count(*)::int as n from public.messages where texte ~ '\\(tour '")).toEqual([{ n: 0 }]);
  });

  test("aucun autre compte n'est touché", async () => {
    expect(await lignes("select count(*)::int as n from public.annonces where auteur = $1 and titre = $2", [mat, GALA])).toEqual([{ n: 1 }]);
    expect(await lignes("select count(*)::int as n from public.demandes where destinataire = $1 and statut = 'en_attente'", [tom])).toEqual([{ n: 3 }]);
    expect(await lignes("select competences from public.profils where id = any($1::uuid[])", [[tom, mat, lea]])).toEqual([{ competences: [] }, { competences: [] }, { competences: [] }]);
    expect(await lignes("select count(*)::int as n from public.avis a where not exists (select 1 from auth.users u where u.id = a.auteur and u.raw_app_meta_data ->> 'exemple' = 'true')")).toEqual([{ n: 0 }]);
  });
});

describe("profils d'exemple", () => {
  test("les 13 ont des compétences (10 au plus, 40 caractères au plus)", async () => {
    const r = await lignes<{ competences: string[] }>("select p.competences from public.profils p join auth.users u on u.id = p.id where u.raw_app_meta_data ->> 'exemple' = 'true'");
    expect(r).toHaveLength(13);
    for (const { competences } of r) {
      expect(competences.length).toBeGreaterThanOrEqual(4);
      expect(competences.length).toBeLessThanOrEqual(10);
      for (const c of competences) expect(c.length).toBeLessThanOrEqual(40);
    }
  });

  test("Bordeaux a 7 annonces d'exemple de plus, et les 7 univers", async () => {
    const r = await lignes<{ categorie: string }>("select categorie from public.annonces where campus = 'bordeaux' and statut = 'ouverte' and exemple");
    expect(r).toHaveLength(12);
    expect(new Set(r.map((a) => a.categorie)).size).toBe(7);
    expect(await lignes("select univers from public.annonces where univers is not null order by 1")).toEqual([{ univers: "Langues" }, { univers: "Musique" }]);
  });

  test("13 échanges acceptés entre profils d'exemple du même campus, avec des messages lus", async () => {
    const d = await lignes<{ meme_campus: boolean; messages: number; non_lus: number }>(`
      select (select campus from public.preferences where id = d.demandeur) = (select campus from public.preferences where id = d.destinataire) as meme_campus,
             (select count(*)::int from public.messages m where m.demande = d.id) as messages,
             (select count(*)::int from public.messages m where m.demande = d.id and not m.lu) as non_lus
        from public.demandes d
        join auth.users u1 on u1.id = d.demandeur and u1.raw_app_meta_data ->> 'exemple' = 'true'
        join auth.users u2 on u2.id = d.destinataire and u2.raw_app_meta_data ->> 'exemple' = 'true'
       where d.statut = 'acceptee'`);
    expect(d).toHaveLength(13);
    for (const x of d) {
      expect(x.meme_campus).toBe(true);
      expect(x.messages).toBeGreaterThanOrEqual(2);
      expect(x.non_lus).toBe(0);
    }
  });

  test("26 avis, tous « exemple », entre profils d'exemple, et chacun des 13 en a reçu", async () => {
    const r = await lignes<{ exemple: boolean; passe: boolean }>("select exemple, cree_le < now() as passe from public.avis");
    expect(r).toHaveLength(26);
    expect(r.every((a) => a.exemple && a.passe)).toBe(true);
    expect(await lignes("select count(distinct cible)::int as n from public.avis")).toEqual([{ n: 13 }]);
  });

  test("le profil public affiche les avis avec leur marque « exemple », sans identifiant", async () => {
    const [nora] = await lignes<{ id: string }>("select id from public.profils where prenom = 'Nora'");
    await commeVisiteur(base);
    const r = await lignes<Record<string, unknown>>("select * from public.avis_publics($1)", [nora.id]);
    await commeAdministrateur(base);
    expect(r.length).toBeGreaterThanOrEqual(2);
    expect(r.every((a) => a.exemple === true)).toBe(true);
    expect(Object.keys(r[0]).sort()).toEqual(["commentaire", "cree_le", "exemple", "note", "prenom_auteur"]);
  });
});
