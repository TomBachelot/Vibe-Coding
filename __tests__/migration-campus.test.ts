// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, commeCompte, commeVisiteur, comptesDeTest, creerBase, inscrire, type ComptesDeTest } from "./outils/base";

// Campus (05/11) : chacun choisit son campus ESP · ESD à l'inscription et ne voit que les annonces de son campus.
// Sam et Léa sont à Paris (comptes de test) ; Hugo, inscrit ici, est à Lyon ; Nora n'a pas encore de campus
// (compte créé avant cette règle).
let base: PGlite;
let c: ComptesDeTest;
let hugo: string;
let nora: string;

beforeAll(async () => {
  base = await creerBase();
  c = await comptesDeTest(base);
  await commeAdministrateur(base);
  hugo = await inscrire(base, "hugo.test@mail-esp.com", { prenom: "Hugo", campus: "lyon" });
  nora = await inscrire(base, "nora.test@mail-esd.com", { prenom: "Nora" });
  await base.query("update auth.users set email_confirmed_at = now() where id = any($1::uuid[])", [[hugo, nora]]);
}, 60_000);

beforeEach(async () => {
  await commeAdministrateur(base);
  await base.exec("begin");
});

afterEach(async () => {
  await base.exec("rollback");
});

async function essayer(sql: string, params: unknown[] = []) {
  await base.exec("savepoint essai");
  try {
    const r = await base.query(sql, params);
    await base.exec("release savepoint essai");
    return { refuse: false, lignes: r.affectedRows || r.rows.length, rows: r.rows as Record<string, unknown>[] };
  } catch (e) {
    await base.exec("rollback to savepoint essai");
    return { refuse: true, lignes: 0, rows: [], message: (e as Error).message };
  }
}

const lignes = async (sql: string, params: unknown[] = []) => (await base.query<Record<string, unknown>>(sql, params)).rows;

async function annonceDe(qui: string, titre = "Photos de vos soirées") {
  await commeCompte(base, qui);
  const { rows } = await base.query<{ id: string }>(
    "insert into public.annonces (type, categorie, titre, description) values ('propose', 'photo', $1, 'Je fais des photos de soirées avec mon reflex, retouches comprises.') returning id",
    [titre],
  );
  return rows[0].id;
}

describe("campus choisi à l'inscription", () => {
  test("le campus du formulaire est gardé dans les préférences (privées) ; Sam et Léa sont à Paris, Hugo à Lyon", async () => {
    expect(await lignes("select id, campus from public.preferences where id = any($1::uuid[]) order by campus", [[c.sam, c.lea, hugo]])).toEqual(
      expect.arrayContaining([
        { id: c.sam, campus: "paris" },
        { id: c.lea, campus: "paris" },
        { id: hugo, campus: "lyon" },
      ]),
    );
  });

  test("liste fermée des 6 campus : un campus inconnu ou absent n'est pas enregistré (il sera demandé à la connexion)", async () => {
    const inconnu = await inscrire(base, "x.test@mail-esd.com", { prenom: "Xavier", campus: "berlin" });
    const bricole = await inscrire(base, "y.test@mail-esd.com", { prenom: "Yanis", campus: "paris'); drop table public.annonces; --" });
    expect(await lignes("select campus from public.preferences where id = any($1::uuid[])", [[inconnu, bricole, nora]])).toEqual([{ campus: null }, { campus: null }, { campus: null }]);
    expect(await essayer("update public.preferences set campus = 'berlin' where id = $1", [c.sam])).toMatchObject({ refuse: true });
  });

  test("chacun choisit ou change son propre campus, jamais celui d'un autre ; on ne revient pas à « aucun campus »", async () => {
    await commeCompte(base, nora);
    expect(await essayer("update public.preferences set campus = 'nantes' where id = $1", [nora])).toMatchObject({ refuse: false, lignes: 1 });
    expect(await essayer("update public.preferences set campus = null where id = $1", [nora])).toMatchObject({ refuse: true });
    await commeCompte(base, c.intrus);
    expect(await essayer("update public.preferences set campus = 'lille' where id = $1", [c.sam])).toMatchObject({ lignes: 0 });
    await commeAdministrateur(base);
    expect(await lignes("select campus from public.preferences where id = $1", [c.sam])).toEqual([{ campus: "paris" }]);
  });

  test("mon_campus() ne renvoie que le campus du compte connecté ; un visiteur ne peut pas l'appeler", async () => {
    await commeCompte(base, hugo);
    expect(await lignes("select public.mon_campus() as campus")).toEqual([{ campus: "lyon" }]);
    await commeVisiteur(base);
    expect((await essayer("select public.mon_campus()")).refuse).toBe(true);
  });
});

describe("annonces : chacun ne voit que son campus", () => {
  test("une annonce prend le campus de son auteur, posé par la base ; l'API ne peut pas l'écrire", async () => {
    const id = await annonceDe(c.sam);
    expect(await lignes("select campus from public.annonces where id = $1", [id])).toEqual([{ campus: "paris" }]);
    await commeCompte(base, hugo);
    const force = await essayer(
      "insert into public.annonces (type, categorie, titre, description, campus) values ('propose', 'dev', 'Site vitrine', 'Je code ton site vitrine en Next.js.', 'paris')",
    );
    expect(force.refuse).toBe(true);
    await commeCompte(base, c.sam);
    expect((await essayer("update public.annonces set campus = 'lyon' where id = $1", [id])).refuse).toBe(true);
  });

  test("Léa (Paris) voit l'annonce de Sam (Paris) ; Hugo (Lyon) n'en voit aucune ligne, même par requête directe", async () => {
    const id = await annonceDe(c.sam);
    await commeCompte(base, c.lea);
    expect(await lignes("select id from public.annonces where id = $1", [id])).toHaveLength(1);
    await commeCompte(base, hugo);
    expect(await lignes("select id from public.annonces where id = $1", [id])).toHaveLength(0);
    expect(await lignes("select id from public.annonces")).toHaveLength(0);
  });

  test("Hugo voit les annonces de Lyon, et l'auteur voit toujours les siennes", async () => {
    const lyon = await annonceDe(hugo, "Montage de vos vidéos");
    await commeCompte(base, c.sam);
    expect(await lignes("select id from public.annonces where id = $1", [lyon])).toHaveLength(0);
    await commeCompte(base, hugo);
    expect(await lignes("select id, campus from public.annonces")).toEqual([{ id: lyon, campus: "lyon" }]);
  });

  test("un visiteur voit les annonces ouvertes de tous les campus (il choisit son campus à l'écran)", async () => {
    const paris = await annonceDe(c.sam);
    const lyon = await annonceDe(hugo, "Montage de vos vidéos");
    await commeVisiteur(base);
    expect(await lignes("select id from public.annonces where campus = 'lyon'")).toEqual([{ id: lyon }]);
    expect(await lignes("select id from public.annonces where campus = 'paris'")).toEqual([{ id: paris }]);
  });

  test("sans campus choisi : aucune annonce des autres, et publier est refusé tant que le campus n'est pas choisi", async () => {
    await annonceDe(c.sam);
    await commeCompte(base, nora);
    expect(await lignes("select id from public.annonces")).toHaveLength(0);
    expect(
      await essayer("insert into public.annonces (type, categorie, titre, description) values ('cherche', 'dev', 'Un site pour mon asso', 'Je cherche quelqu’un pour coder le site de mon asso.')"),
    ).toMatchObject({ refuse: true, message: expect.stringContaining("campus") });
  });

  test("changer de campus emmène mes annonces : Sam passe à Lyon, Hugo voit son annonce, Léa ne la voit plus", async () => {
    const id = await annonceDe(c.sam);
    await commeCompte(base, c.sam);
    await base.query("update public.preferences set campus = 'lyon' where id = $1", [c.sam]);
    await commeCompte(base, hugo);
    expect(await lignes("select campus from public.annonces where id = $1", [id])).toEqual([{ campus: "lyon" }]);
    await commeCompte(base, c.lea);
    expect(await lignes("select id from public.annonces where id = $1", [id])).toHaveLength(0);
  });
});

describe("demandes de contact entre campus", () => {
  test("Hugo (Lyon) ne peut pas demander le contact sur l'annonce de Sam (Paris), même par requête directe", async () => {
    const id = await annonceDe(c.sam);
    await commeCompte(base, hugo);
    expect(await essayer("insert into public.demandes (annonce, message) values ($1, 'Salut, je passe par Paris, dispo ?')", [id])).toMatchObject({ refuse: true });
    await commeAdministrateur(base);
    expect(await lignes("select 1 from public.demandes where demandeur = $1", [hugo])).toHaveLength(0);
  });

  test("Léa (Paris) demande le contact ; si Sam change ensuite de campus, la demande reste lisible par les deux", async () => {
    const id = await annonceDe(c.sam);
    await commeCompte(base, c.lea);
    const { rows } = await base.query<{ id: string }>("insert into public.demandes (annonce, message) values ($1, 'Bonjour Sam, dispo pour le gala ?') returning id", [id]);
    await commeCompte(base, c.sam);
    await base.query("update public.preferences set campus = 'lille' where id = $1", [c.sam]);
    for (const qui of [c.sam, c.lea]) {
      await commeCompte(base, qui);
      expect(await lignes("select id from public.demandes where id = $1", [rows[0].id])).toHaveLength(1);
    }
    await commeCompte(base, hugo);
    expect(await lignes("select id from public.demandes where id = $1", [rows[0].id])).toHaveLength(0);
  });
});

describe("protections", () => {
  test("le campus n'est pas une coordonnée : préférences toujours privées, aucun droit d'écriture du campus d'une annonce", async () => {
    await commeVisiteur(base);
    expect((await essayer("select campus from public.preferences")).refuse).toBe(true);
    await commeAdministrateur(base);
    const droits = await lignes(
      "select has_column_privilege('authenticated', 'public.annonces', 'campus', 'INSERT') as i, has_column_privilege('authenticated', 'public.annonces', 'campus', 'UPDATE') as u, has_column_privilege('authenticated', 'public.preferences', 'campus', 'UPDATE') as p",
    );
    expect(droits).toEqual([{ i: false, u: false, p: true }]);
  });
});
