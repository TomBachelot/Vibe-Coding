import { describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeCompte, commeVisiteur, commeAdministrateur, creerBase, inscrire, lireMigration } from "./outils/base";

// Simulation d'un site vivant (19/11, ta demande) : des profils et des annonces marqués « exemple » dans la base,
// pour ton check-up en ligne. La migration passe par les vrais déclencheurs (campus, limites, aucune coordonnée)
// et ne fait rien sur une base sans compte réel (base de test, base vide).
const FICHIER = "20261119120000_simulation_site_vivant.sql";

async function baseAvecProprietaire(): Promise<{ base: PGlite; moi: string }> {
  const base = await creerBase({ sauf: FICHIER });
  // Ton compte, créé avant les campus (campus vide), avec son annonce « [Test] » sans campus
  const moi = await inscrire(base, "proprietaire@mail-esp.com", { prenom: "Tom" });
  await commeAdministrateur(base);
  await base.exec("alter table public.annonces disable trigger poser_campus_annonce");
  await base.query("insert into public.annonces (auteur, type, categorie, titre, description) values ($1, 'propose', 'photo', '[Test] Photos de soirées', 'Une annonce de test créée avant les campus.')", [moi]);
  await base.exec("alter table public.annonces enable trigger poser_campus_annonce");
  await base.exec(lireMigration(FICHIER));
  return { base, moi };
}

describe("simulation d'un site vivant", () => {
  test("base sans compte réel (base de test) : rien n'est créé", async () => {
    const base = await creerBase();
    await commeAdministrateur(base);
    const { rows } = await base.query<{ n: number }>("select count(*)::int as n from auth.users");
    expect(rows[0].n).toBe(0);
    const annonces = await base.query<{ n: number }>("select count(*)::int as n from public.annonces");
    expect(annonces.rows[0].n).toBe(0);
  });

  test("ton annonce « [Test] » est supprimée et ton compte prend le campus de Bordeaux", async () => {
    const { base, moi } = await baseAvecProprietaire();
    const test = await base.query("select 1 from public.annonces where titre like '[Test]%'");
    expect(test.rows).toHaveLength(0);
    const { rows } = await base.query<{ campus: string }>("select campus from public.preferences where id = $1", [moi]);
    expect(rows[0].campus).toBe("bordeaux");
  });

  test("13 profils simulés : marqués « exemple », bloqués, sans mot de passe, adresses de l'école, 2 ou 3 par campus", async () => {
    const { base } = await baseAvecProprietaire();
    const { rows } = await base.query<{ email: string; bloque: boolean; mdp: string; campus: string; prenom: string }>(
      `select u.email, u.banned_until > now() as bloque, u.encrypted_password as mdp, p.campus, pr.prenom
         from auth.users u join public.preferences p on p.id = u.id join public.profils pr on pr.id = u.id
        where u.raw_app_meta_data ->> 'exemple' = 'true'`,
    );
    expect(rows).toHaveLength(13);
    for (const r of rows) {
      expect(r.email).toMatch(/^trokeo-exemple-[a-z]+@mail-esp\.com$/);
      expect(r.bloque).toBe(true);
      expect(r.mdp).toBe("");
      expect(r.prenom).toMatch(/^[A-ZÀ-Ý][a-zà-ÿ]+$/);
    }
    const parCampus = rows.reduce<Record<string, number>>((t, r) => ({ ...t, [r.campus]: (t[r.campus] ?? 0) + 1 }), {});
    expect(parCampus).toEqual({ paris: 2, lyon: 2, bordeaux: 3, toulouse: 2, nantes: 2, lille: 2 });
  });

  test("24 annonces simulées, 4 par campus, toutes marquées « exemple », ouvertes, sur les 7 univers et les 2 types", async () => {
    const { base, moi } = await baseAvecProprietaire();
    const { rows } = await base.query<{ campus: string; categorie: string; type: string; statut: string }>("select campus, categorie, type, statut from public.annonces where exemple and auteur <> $1", [moi]);
    expect(rows).toHaveLength(24);
    for (const c of ["paris", "lyon", "bordeaux", "toulouse", "nantes", "lille"]) expect(rows.filter((r) => r.campus === c)).toHaveLength(4);
    expect(new Set(rows.map((r) => r.categorie)).size).toBe(7);
    expect(new Set(rows.map((r) => r.type))).toEqual(new Set(["propose", "cherche"]));
    expect(rows.every((r) => r.statut === "ouverte")).toBe(true);
  });

  test("une annonce à ton nom à Bordeaux (marquée « exemple »), avec 3 demandes reçues, en attente et pas encore vues", async () => {
    const { base, moi } = await baseAvecProprietaire();
    const mienne = await base.query<{ id: string; campus: string }>("select id, campus from public.annonces where auteur = $1 and exemple", [moi]);
    expect(mienne.rows).toHaveLength(1);
    expect(mienne.rows[0].campus).toBe("bordeaux");
    const { rows } = await base.query<{ statut: string; vue: boolean; destinataire: string }>("select statut, vue_par_destinataire as vue, destinataire from public.demandes where annonce = $1", [mienne.rows[0].id]);
    expect(rows).toHaveLength(3);
    expect(rows.every((d) => d.statut === "en_attente" && !d.vue && d.destinataire === moi)).toBe(true);
  });

  test("règles intactes : un visiteur voit les 25 annonces ouvertes ; ton compte voit les 5 de Bordeaux, et les demandes qui le concernent", async () => {
    const { base, moi } = await baseAvecProprietaire();
    await commeVisiteur(base);
    const visiteur = await base.query("select id from public.annonces");
    expect(visiteur.rows).toHaveLength(25);
    await commeCompte(base, moi);
    const bordeaux = await base.query<{ campus: string }>("select campus from public.annonces");
    expect(bordeaux.rows).toHaveLength(5);
    expect(bordeaux.rows.every((r) => r.campus === "bordeaux")).toBe(true);
    const demandes = await base.query("select id from public.demandes");
    expect(demandes.rows).toHaveLength(3);
  });

  test("effaçable d'un coup : supprimer les profils « exemple » et les annonces « exemple » ne laisse rien, sauf ton compte", async () => {
    const { base, moi } = await baseAvecProprietaire();
    await commeAdministrateur(base);
    await base.exec("delete from public.annonces where exemple; delete from auth.users where raw_app_meta_data ->> 'exemple' = 'true';");
    const restes = await base.query<{ u: number; a: number; d: number }>("select (select count(*)::int from auth.users) as u, (select count(*)::int from public.annonces) as a, (select count(*)::int from public.demandes) as d");
    expect(restes.rows[0]).toEqual({ u: 1, a: 0, d: 0 });
    const moiEncore = await base.query("select 1 from public.profils where id = $1", [moi]);
    expect(moiEncore.rows).toHaveLength(1);
  });
});
