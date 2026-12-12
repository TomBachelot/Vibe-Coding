// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, commeCompte, commeVisiteur, comptesDeTest, creerBase, type ComptesDeTest } from "./outils/base";

// B1 : la table des annonces et sa RLS. Lisible par tous si elle est ouverte, par son auteur dans tous les cas ;
// modifiable, close, rouverte ou supprimée par son auteur seul (règle d'or 2). Vérifié avec Sam, Léa et Intrus.
let base: PGlite;
let comptes: ComptesDeTest;

// Une base avec toutes les migrations et les trois comptes, construite une fois. Chaque test tourne dans une
// transaction annulée à la fin : il repart de zéro, sans reconstruire la base (qui occupait le processeur au
// point de ralentir les autres fichiers de tests).
beforeAll(async () => {
  base = await creerBase();
  comptes = await comptesDeTest(base);
}, 60_000);

beforeEach(async () => {
  await commeAdministrateur(base);
  await base.exec("begin");
});

afterEach(async () => {
  await base.exec("rollback");
});

// Une requête refusée par la base renvoie une erreur ; acceptée, le nombre de lignes lues ou touchées.
// Le point de sauvegarde annule la seule requête refusée, et le test continue dans sa transaction.
async function essayer(sql: string, params: unknown[] = []) {
  await base.exec("savepoint essai");
  try {
    const r = await base.query(sql, params);
    await base.exec("release savepoint essai");
    return { refuse: false, lignes: r.affectedRows || r.rows.length };
  } catch (e) {
    await base.exec("rollback to savepoint essai");
    return { refuse: true, lignes: 0, message: (e as Error).message };
  }
}

type Annonce = { type?: string; categorie?: string; titre?: string; description?: string };
const ANNONCE = {
  type: "propose",
  categorie: "photo",
  titre: "Photos de vos soirées",
  description: "Je fais des photos de soirées avec mon reflex, retouches comprises.",
};

// Publier comme le compte actif : seules les colonnes du formulaire sont envoyées
async function publier(a: Annonce = {}) {
  const v = { ...ANNONCE, ...a };
  const { rows } = await base.query<{ id: string }>(
    "insert into public.annonces (type, categorie, titre, description) values ($1, $2, $3, $4) returning id",
    [v.type, v.categorie, v.titre, v.description],
  );
  return rows[0].id;
}

async function essayerDePublier(a: Annonce = {}) {
  const v = { ...ANNONCE, ...a };
  return essayer("insert into public.annonces (type, categorie, titre, description) values ($1, $2, $3, $4)", [v.type, v.categorie, v.titre, v.description]);
}

async function lireCommeAdministrateur(id: string) {
  await commeAdministrateur(base);
  const { rows } = await base.query<Record<string, unknown>>("select * from public.annonces where id = $1", [id]);
  return rows[0];
}

async function annonceDeSam(a: Annonce = {}) {
  await commeCompte(base, comptes.sam);
  return publier(a);
}

describe("publier une annonce", () => {
  test("Sam publie : l'annonce est à lui, ouverte, pas un exemple, datée", async () => {
    const id = await annonceDeSam();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    const a = await lireCommeAdministrateur(id);
    expect(a).toMatchObject({ auteur: comptes.sam, statut: "ouverte", exemple: false, ...ANNONCE });
    expect(a.cree_le).toBeInstanceOf(Date);
    expect(a.modifie_le).toBeInstanceOf(Date);
  });

  test("un visiteur sans compte ne peut pas publier", async () => {
    await commeVisiteur(base);
    expect(await essayerDePublier()).toMatchObject({ refuse: true });
  });

  test("Intrus ne peut pas publier au nom de Sam", async () => {
    await commeCompte(base, comptes.intrus);
    const r = await essayer(
      "insert into public.annonces (auteur, type, categorie, titre, description) values ($1, 'propose', 'photo', 'Fausse annonce', 'Annonce publiée au nom de quelqu’un d’autre.')",
      [comptes.sam],
    );
    expect(r).toMatchObject({ refuse: true });
    await commeAdministrateur(base);
    expect((await base.query("select * from public.annonces")).rows).toHaveLength(0);
  });

  test.each([
    ["déjà pourvue", "statut", "pourvue"],
    ["déjà masquée", "statut", "masquee"],
    ["marquée « Exemple »", "exemple", true],
    ["avec une autre date", "cree_le", "2020-01-01"],
  ])("Sam ne peut pas publier une annonce %s", async (_cas, colonne, valeur) => {
    await commeCompte(base, comptes.sam);
    const r = await essayer(
      `insert into public.annonces (type, categorie, titre, description, ${colonne}) values ('propose', 'photo', 'Photos de soirées', 'Je fais des photos de soirées avec mon reflex.', $1)`,
      [valeur],
    );
    expect(r).toMatchObject({ refuse: true });
  });
});

describe("lire les annonces", () => {
  test("une annonce ouverte est lisible par un visiteur, par Léa et par Intrus", async () => {
    const id = await annonceDeSam();
    await commeVisiteur(base);
    expect((await base.query("select titre from public.annonces where id = $1", [id])).rows).toEqual([{ titre: ANNONCE.titre }]);
    for (const qui of [comptes.lea, comptes.intrus]) {
      await commeCompte(base, qui);
      expect((await base.query("select titre from public.annonces where id = $1", [id])).rows).toEqual([{ titre: ANNONCE.titre }]);
    }
  });

  test.each(["pourvue", "masquee"])("une annonce %s n'est lisible que par son auteur : 0 ligne pour les autres", async (statut) => {
    const id = await annonceDeSam();
    await commeAdministrateur(base);
    await base.query("update public.annonces set statut = $1 where id = $2", [statut, id]);
    await commeVisiteur(base);
    expect((await base.query("select * from public.annonces")).rows).toHaveLength(0);
    for (const qui of [comptes.lea, comptes.intrus]) {
      await commeCompte(base, qui);
      expect((await base.query("select * from public.annonces")).rows).toHaveLength(0);
      expect((await base.query("select * from public.annonces where id = $1", [id])).rows).toHaveLength(0);
    }
    await commeCompte(base, comptes.sam);
    expect((await base.query<{ statut: string }>("select statut from public.annonces where id = $1", [id])).rows).toEqual([{ statut }]);
  });

  test("l'annonce ne contient aucune coordonnée : seulement les colonnes prévues", async () => {
    const { rows } = await base.query<{ column_name: string }>(
      "select column_name from information_schema.columns where table_schema = 'public' and table_name = 'annonces'",
    );
    expect(rows.map((r) => r.column_name).sort()).toEqual(
      // campus (05/11) : celui de l'auteur, posé par la base ; ce n'est pas une coordonnée (migration *_campus.sql)
      // univers (26/11, ton choix après alerte) : univers libre d'une annonce « Autre », sans coordonnées (*_univers_libres.sql)
      ["auteur", "campus", "categorie", "cree_le", "description", "exemple", "id", "modifie_le", "statut", "titre", "type", "univers"].sort(),
    );
  });
});

describe("Intrus face à l'annonce de Sam (requêtes directes)", () => {
  test("modifier, clore ou supprimer l'annonce de Sam ne touche aucune ligne", async () => {
    const id = await annonceDeSam();
    await commeCompte(base, comptes.intrus);
    for (const sql of [
      "update public.annonces set titre = 'Annonce piratée' where id = $1",
      "update public.annonces set description = 'Description remplacée par Intrus.' where id = $1",
      "update public.annonces set statut = 'pourvue' where id = $1",
      "delete from public.annonces where id = $1",
    ]) {
      expect(await essayer(sql, [id]), sql).toMatchObject({ lignes: 0 });
    }
    expect(await lireCommeAdministrateur(id)).toMatchObject({ statut: "ouverte", ...ANNONCE });
  });

  test("Intrus ne peut pas s'approprier l'annonce de Sam", async () => {
    const id = await annonceDeSam();
    await commeCompte(base, comptes.intrus);
    expect((await essayer("update public.annonces set auteur = $1 where id = $2", [comptes.intrus, id])).lignes).toBe(0);
    expect(await lireCommeAdministrateur(id)).toMatchObject({ auteur: comptes.sam });
  });

  test("un visiteur ne peut ni modifier, ni clore, ni supprimer", async () => {
    const id = await annonceDeSam();
    await commeVisiteur(base);
    expect(await essayer("update public.annonces set titre = 'Annonce piratée' where id = $1", [id])).toMatchObject({ refuse: true });
    expect(await essayer("update public.annonces set statut = 'pourvue' where id = $1", [id])).toMatchObject({ refuse: true });
    expect(await essayer("delete from public.annonces where id = $1", [id])).toMatchObject({ refuse: true });
    expect(await lireCommeAdministrateur(id)).toMatchObject({ statut: "ouverte", ...ANNONCE });
  });
});

describe("Sam gère son annonce", () => {
  test("il la modifie : le texte change et la date de modification avance", async () => {
    const id = await annonceDeSam();
    // Le test tient dans une transaction, où l'heure ne bouge pas : la date de modification est d'abord reculée
    await commeAdministrateur(base);
    await base.exec("alter table public.annonces disable trigger dater_modification_annonce");
    await base.query("update public.annonces set modifie_le = '2020-01-01' where id = $1", [id]);
    await base.exec("alter table public.annonces enable trigger dater_modification_annonce");
    await commeCompte(base, comptes.sam);
    const r = await essayer("update public.annonces set titre = 'Photos de soirées et de galas', categorie = 'video' where id = $1", [id]);
    expect(r).toMatchObject({ refuse: false, lignes: 1 });
    expect(await lireCommeAdministrateur(id)).toMatchObject({ titre: "Photos de soirées et de galas", categorie: "video" });
    const { rows } = await base.query("select modifie_le = now() as avance from public.annonces where id = $1", [id]);
    expect(rows).toEqual([{ avance: true }]);
  });

  test("il la clôt (pourvue), puis la rouvre", async () => {
    const id = await annonceDeSam();
    await commeCompte(base, comptes.sam);
    expect(await essayer("update public.annonces set statut = 'pourvue' where id = $1", [id])).toMatchObject({ lignes: 1 });
    expect(await essayer("update public.annonces set statut = 'ouverte' where id = $1", [id])).toMatchObject({ lignes: 1 });
    expect(await lireCommeAdministrateur(id)).toMatchObject({ statut: "ouverte" });
  });

  test("il la supprime", async () => {
    const id = await annonceDeSam();
    await commeCompte(base, comptes.sam);
    expect(await essayer("delete from public.annonces where id = $1", [id])).toMatchObject({ lignes: 1 });
    expect(await lireCommeAdministrateur(id)).toBeUndefined();
  });

  test("« masquée » est réservée à la modération : Sam ne peut ni masquer, ni démasquer, ni modifier une annonce masquée", async () => {
    const id = await annonceDeSam();
    await commeCompte(base, comptes.sam);
    expect((await essayer("update public.annonces set statut = 'masquee' where id = $1", [id])).refuse).toBe(true);
    await commeAdministrateur(base);
    await base.query("update public.annonces set statut = 'masquee' where id = $1", [id]);
    await commeCompte(base, comptes.sam);
    expect(await essayer("update public.annonces set statut = 'ouverte' where id = $1", [id])).toMatchObject({ lignes: 0 });
    expect(await essayer("update public.annonces set titre = 'Titre corrigé en douce' where id = $1", [id])).toMatchObject({ lignes: 0 });
    expect(await lireCommeAdministrateur(id)).toMatchObject({ statut: "masquee", titre: ANNONCE.titre });
  });

  test.each([
    ["l'auteur", "auteur = '00000000-0000-0000-0000-000000000000'"],
    ["l'étiquette « Exemple »", "exemple = true"],
    ["la date de création", "cree_le = '2020-01-01'"],
    ["la date de modification", "modifie_le = '2020-01-01'"],
    ["l'identifiant", "id = gen_random_uuid()"],
  ])("Sam ne peut pas changer %s de son annonce", async (_cas, changement) => {
    const id = await annonceDeSam();
    const avant = await lireCommeAdministrateur(id);
    await commeCompte(base, comptes.sam);
    expect((await essayer(`update public.annonces set ${changement} where id = $1`, [id])).refuse).toBe(true);
    expect(await lireCommeAdministrateur(id)).toEqual(avant);
  });

  test("supprimer le compte de Sam supprime ses annonces (préparation de « Supprimer mon compte »)", async () => {
    await annonceDeSam();
    await annonceDeSam({ type: "cherche", categorie: "covoiturage", titre: "Covoiturage pour Lyon", description: "Je cherche un covoiturage pour Lyon vendredi soir." });
    await commeCompte(base, comptes.lea);
    await publier({ type: "cherche", titre: "Photographe pour le gala", description: "Je cherche un photographe pour le gala de mon asso." });
    await commeAdministrateur(base);
    await base.query("delete from auth.users where id = $1", [comptes.sam]);
    const { rows } = await base.query<{ auteur: string }>("select auteur from public.annonces");
    expect(rows).toEqual([{ auteur: comptes.lea }]);
  });
});

describe("règles du formulaire, appliquées aussi par la base (requête directe)", () => {
  test.each([
    ["un titre de 4 caractères", { titre: "Abcd" }],
    ["un titre de 81 caractères", { titre: "A".repeat(81) }],
    ["un titre fait d'espaces", { titre: "        " }],
    ["un titre avec des espaces au bord", { titre: "  Photos de soirées  " }],
    ["un titre avec un retour à la ligne", { titre: "Photos\nde soirées" }],
    ["une description de 19 caractères", { description: "D".repeat(19) }],
    ["une description de 1 001 caractères", { description: "D".repeat(1001) }],
    ["une description gonflée d'espaces", { description: "Court" + " ".repeat(30) }],
    ["une description avec un caractère de contrôle", { description: "Je fais des photos de soirées\u0007 avec mon reflex." }],
    ["une catégorie hors liste", { categorie: "musique" }],
    ["une catégorie écrite comme son libellé", { categorie: "Photo" }],
    ["un type hors liste", { type: "vend" }],
    ["un titre vide", { titre: "" }],
  ])("refuse %s", async (_cas, a) => {
    await commeCompte(base, comptes.sam);
    expect(await essayerDePublier(a)).toMatchObject({ refuse: true });
    await commeAdministrateur(base);
    expect((await base.query("select * from public.annonces")).rows).toHaveLength(0);
  });

  test("accepte les bornes : titre de 5 et 80 caractères, description de 20 et 1 000 caractères", async () => {
    await commeCompte(base, comptes.sam);
    await publier({ titre: "A".repeat(5), description: "D".repeat(20) });
    await publier({ titre: "A".repeat(80), description: "D".repeat(1000) });
  });

  test("accepte chaque catégorie de la liste et les deux types", async () => {
    await commeCompte(base, comptes.sam);
    const categories = ["photo", "video", "dev", "community-management", "logement-coloc", "covoiturage", "autre"];
    for (const [i, categorie] of categories.entries()) {
      // Textes numérotés : deux annonces ouvertes identiques d'un même compte sont refusées (anti-doublon, 12/12)
      await publier({ categorie, type: i % 2 ? "cherche" : "propose", titre: `${ANNONCE.titre} ${i + 1}`, description: `${ANNONCE.description} (${i + 1})` });
    }
    await commeAdministrateur(base);
    expect((await base.query("select count(*)::int as n from public.annonces")).rows).toEqual([{ n: 7 }]);
  });

  test("garde le code, les emojis, les accents et les retours à la ligne tels quels (l'affichage en texte est vérifié en B3)", async () => {
    await commeCompte(base, comptes.sam);
    const titre = "<script>alert(1)</script>";
    const description = "📸 Shooting d'été, soirée à l'École : « déjà » prêt !\nRetouches incluses 👩🏽‍💻";
    const id = await publier({ titre, description });
    expect(await lireCommeAdministrateur(id)).toMatchObject({ titre, description });
  });

  test("compte en caractères, pas en octets : 80 emojis ou lettres accentuées passent", async () => {
    await commeCompte(base, comptes.sam);
    await publier({ titre: "é".repeat(80) });
    await publier({ titre: "📸".repeat(80), description: `${ANNONCE.description} (2)` });
  });
});

describe("aucune coordonnée dans une annonce (règle d'or 1), même par requête directe", () => {
  const coordonnees = [
    "06 12 34 56 78",
    "0612345678",
    "06.12.34.56.78",
    "06-12-34-56-78",
    "+33 6 12 34 56 78",
    "+33 (0)6 12 34 56 78",
    "+33612345678",
    "0033 6 12 34 56 78",
    "sam@mail-esd.com",
    "sam.photo@gmail.com",
    "@sam.photo",
    "@sam_photo",
    "https://monsite.fr",
    "http://portfolio.example",
    "www.portfolio.com",
    "instagram.com/sam",
    "linktr.ee/sam",
    "wa.me/33612345678",
  ];

  test.each(coordonnees)("refuse « %s » dans la description", async (c) => {
    await commeCompte(base, comptes.sam);
    expect(await essayerDePublier({ description: `Pour me joindre : ${c} ou sur place.` })).toMatchObject({ refuse: true, message: expect.stringContaining("annonce_sans_coordonnees") });
  });

  test.each(coordonnees)("refuse « %s » dans le titre", async (c) => {
    await commeCompte(base, comptes.sam);
    expect(await essayerDePublier({ titre: `Photos ${c}` })).toMatchObject({ refuse: true, message: expect.stringContaining("annonce_sans_coordonnees") });
  });

  test("refuse aussi une coordonnée ajoutée en modifiant l'annonce", async () => {
    const id = await annonceDeSam();
    await commeCompte(base, comptes.sam);
    expect(await essayer("update public.annonces set description = 'Appelle-moi au 06 12 34 56 78 ce soir.' where id = $1", [id])).toMatchObject({ refuse: true, message: expect.stringContaining("annonce_sans_coordonnees") });
  });

  test.each([
    "Gala du 12/11/2026 à 20 h, salle B204.",
    "Budget 1 500 €, 3 h de shooting, 2 retouches.",
    "Rendez-vous @ la cafèt à 12 h 30.",
    "Logement/coloc près du campus : 450 €/mois.",
    "Site en Node.js et React, promo 2026-2027.",
    "Du 12.11.2026 - 13.11.2026, horaires : 9 h à 18 h.",
    "Week-end du 1er au 3 : départ 18 h, retour dimanche.",
  ])("laisse passer un texte ordinaire : « %s »", async (description) => {
    await commeCompte(base, comptes.sam);
    expect(await essayerDePublier({ description })).toMatchObject({ refuse: false, lignes: 1 });
  });
});

describe("10 annonces ouvertes au maximum par compte (contre le spam par requête directe)", () => {
  async function dixAnnoncesDeSam() {
    await commeCompte(base, comptes.sam);
    const ids: string[] = [];
    // Descriptions numérotées comme les titres : deux annonces ouvertes identiques sont refusées (anti-doublon, 12/12)
    for (let i = 0; i < 10; i++) ids.push(await publier({ titre: `Annonce numéro ${String.fromCharCode(65 + i)}`, description: `${ANNONCE.description} (${String.fromCharCode(65 + i)})` }));
    return ids;
  }

  test("la 11e annonce ouverte est refusée", async () => {
    await dixAnnoncesDeSam();
    expect(await essayerDePublier()).toMatchObject({ refuse: true, message: expect.stringContaining("10 annonces ouvertes") });
    await commeAdministrateur(base);
    expect((await base.query("select count(*)::int as n from public.annonces")).rows).toEqual([{ n: 10 }]);
  });

  test("une annonce close ne compte plus : Sam peut en publier une autre, mais pas rouvrir la close", async () => {
    const ids = await dixAnnoncesDeSam();
    expect(await essayer("update public.annonces set statut = 'pourvue' where id = $1", [ids[0]])).toMatchObject({ lignes: 1 });
    await publier();
    expect(await essayer("update public.annonces set statut = 'ouverte' where id = $1", [ids[0]])).toMatchObject({ refuse: true, message: expect.stringContaining("10 annonces ouvertes") });
  });

  test("la limite est propre à chaque compte : Léa publie même si Sam en a 10", async () => {
    await dixAnnoncesDeSam();
    await commeCompte(base, comptes.lea);
    expect(await essayerDePublier({ type: "cherche" })).toMatchObject({ refuse: false, lignes: 1 });
  });
});

describe("protections de la table", () => {
  test("RLS activée ; règles : lecture des ouvertes par tous, le reste par l'auteur connecté seul", async () => {
    const { rows: rls } = await base.query<{ rls: boolean }>("select relrowsecurity as rls from pg_class where oid = 'public.annonces'::regclass");
    expect(rls).toEqual([{ rls: true }]);
    const { rows } = await base.query<{ commande: string; roles: string; qual: string | null; with_check: string | null }>(
      "select cmd as commande, array_to_string(roles, ',') as roles, qual, with_check from pg_policies where schemaname = 'public' and tablename = 'annonces' order by cmd, policyname",
    );
    const publiques = rows.filter((r) => r.roles.includes("anon"));
    expect(publiques).toHaveLength(1);
    expect(publiques[0]).toMatchObject({ commande: "SELECT" });
    expect(publiques[0].qual).toContain("'ouverte'");
    for (const r of rows.filter((r) => !r.roles.includes("anon"))) {
      expect(r.roles).toBe("authenticated");
      expect(`${r.qual ?? ""} ${r.with_check ?? ""}`).toContain("auth.uid()");
    }
    expect(rows.map((r) => r.commande).sort()).toEqual(["DELETE", "INSERT", "SELECT", "SELECT", "UPDATE"]);
  });

  test("un visiteur n'a que la lecture ; un compte n'écrit que les colonnes du formulaire et le statut", async () => {
    const droits = async (role: string, droit: string) => {
      const { rows } = await base.query<{ colonne: string }>(
        "select column_name as colonne from information_schema.columns where table_schema = 'public' and table_name = 'annonces' and has_column_privilege($1, 'public.annonces', column_name, $2) order by column_name",
        [role, droit],
      );
      return rows.map((r) => r.colonne);
    };
    expect(await droits("anon", "INSERT")).toEqual([]);
    expect(await droits("anon", "UPDATE")).toEqual([]);
    expect((await base.query("select has_table_privilege('anon', 'public.annonces', 'DELETE') as d")).rows).toEqual([{ d: false }]);
    // univers (26/11, ton choix après alerte) : une colonne du formulaire de plus, vérifiée par la base
    expect(await droits("authenticated", "INSERT")).toEqual(["categorie", "description", "titre", "type", "univers"]);
    expect(await droits("authenticated", "UPDATE")).toEqual(["categorie", "description", "statut", "titre", "type", "univers"]);
  });
});
