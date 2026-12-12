// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, commeCompte, commeVisiteur, comptesDeTest, creerBase, type ComptesDeTest } from "./outils/base";

// Univers libres (26/11, ton choix après alerte) : les 7 univers de base restent la catégorie vérifiée par la base ;
// une annonce « Autre » peut porter un univers libre, vérifié lui aussi par la base : 2 à 24 caractères, lettres,
// chiffres, espaces et tirets, sans coordonnées ni lien, remis en forme ; un nom d'univers de base est ramené à
// celui-ci. Seul l'auteur peut l'écrire (règle d'or 2). Vérifié avec Sam, Léa et Intrus.
let base: PGlite;
let comptes: ComptesDeTest;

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

async function essayer(sql: string, params: unknown[] = []) {
  await base.exec("savepoint essai");
  try {
    const r = await base.query<Record<string, unknown>>(sql, params);
    await base.exec("release savepoint essai");
    return { refuse: false, lignes: r.affectedRows || r.rows.length, rows: r.rows };
  } catch (e) {
    await base.exec("rollback to savepoint essai");
    return { refuse: true, lignes: 0, rows: [] as Record<string, unknown>[], message: (e as Error).message };
  }
}

// Textes numérotés : deux annonces ouvertes identiques d'un même compte sont refusées (anti-doublon, 12/12)
let numero = 0;
const publier = (categorie: string, univers: string | null) => {
  numero += 1;
  return essayer(
    "insert into public.annonces (type, categorie, univers, titre, description) values ('propose', $1, $2, $3, $4) returning categorie, univers",
    [categorie, univers, `Cours de guitare ${numero}`, `Je donne des cours de guitare aux débutants, le soir (${numero}).`],
  );
};

describe("univers libres : la base vérifie et met en forme", () => {
  test("Sam publie une annonce « Autre » dans l'univers « Musique »", async () => {
    await commeCompte(base, comptes.sam);
    const r = await publier("autre", "Musique");
    expect(r.refuse).toBe(false);
    expect(r.rows[0]).toEqual({ categorie: "autre", univers: "Musique" });
  });

  test("espaces au bord et en double retirés, première lettre en capitale, le reste en minuscules", async () => {
    await commeCompte(base, comptes.sam);
    expect((await publier("autre", "  musique   ÉLECTRO ")).rows[0]).toEqual({ categorie: "autre", univers: "Musique électro" });
    expect((await publier("autre", "street-art")).rows[0]).toEqual({ categorie: "autre", univers: "Street-art" });
  });

  test("un nom d'univers de base est ramené à celui-ci (pas de doublon « Photo »)", async () => {
    await commeCompte(base, comptes.sam);
    expect((await publier("autre", "PHOTO")).rows[0]).toEqual({ categorie: "photo", univers: null });
    expect((await publier("autre", "vidéo")).rows[0]).toEqual({ categorie: "video", univers: null });
    expect((await publier("autre", "Coloc")).rows[0]).toEqual({ categorie: "logement-coloc", univers: null });
    expect((await publier("autre", "Autre")).rows[0]).toEqual({ categorie: "autre", univers: null });
  });

  test("refusés : trop court, trop long, ponctuation, code, coordonnées et liens", async () => {
    await commeCompte(base, comptes.sam);
    for (const mauvais of ["a", "x".repeat(25), "Musique !", "<script>", "06 12 34 56 78", "www.monsite.fr", "@sam", "sam@mail-esd.com", "Tél 0612345678"]) {
      expect((await publier("autre", mauvais)).refuse, mauvais).toBe(true);
    }
  });

  test("un univers libre n'existe que sous « Autre » : avec une catégorie de base, il est refusé", async () => {
    await commeCompte(base, comptes.sam);
    expect((await publier("photo", "Mariages")).refuse).toBe(true);
  });

  test("la catégorie reste une liste fermée : une catégorie inventée est toujours refusée", async () => {
    await commeCompte(base, comptes.sam);
    expect((await publier("musique", null)).refuse).toBe(true);
  });
});

describe("univers libres : seul l'auteur l'écrit, tout le monde le lit", () => {
  async function annonceDeSam() {
    await commeCompte(base, comptes.sam);
    const r = await publier("autre", "Musique");
    const id = (await base.query<{ id: string }>("select id from public.annonces where univers = 'Musique' limit 1")).rows[0].id;
    expect(r.refuse).toBe(false);
    return id;
  }

  test("Sam change l'univers de son annonce", async () => {
    const id = await annonceDeSam();
    expect((await essayer("update public.annonces set univers = 'Cuisine' where id = $1", [id])).lignes).toBe(1);
  });

  test("Intrus ne peut pas changer l'univers d'une annonce de Sam (0 ligne)", async () => {
    const id = await annonceDeSam();
    await commeCompte(base, comptes.intrus);
    expect((await essayer("update public.annonces set univers = 'Arnaque' where id = $1", [id])).lignes).toBe(0);
    await commeAdministrateur(base);
    expect((await base.query<{ univers: string }>("select univers from public.annonces where id = $1", [id])).rows[0].univers).toBe("Musique");
  });

  test("un visiteur et Léa (même campus) lisent l'univers d'une annonce ouverte", async () => {
    const id = await annonceDeSam();
    await commeVisiteur(base);
    expect((await base.query<{ univers: string }>("select univers from public.annonces where id = $1", [id])).rows[0]?.univers).toBe("Musique");
    await commeCompte(base, comptes.lea);
    expect((await base.query<{ univers: string }>("select univers from public.annonces where id = $1", [id])).rows[0]?.univers).toBe("Musique");
  });

  test("les univers les plus utilisés, comptés par la base avec les règles de lecture (campus de chacun)", async () => {
    await commeCompte(base, comptes.sam);
    await publier("autre", "Musique");
    await publier("autre", "musique");
    await publier("autre", "Cuisine");
    // Intrus part au campus de Lyon (dans cette transaction seulement) et y publie
    await commeAdministrateur(base);
    await base.query("update public.preferences set campus = 'lyon' where id = $1", [comptes.intrus]);
    await commeCompte(base, comptes.intrus);
    await publier("autre", "Échecs");
    await commeCompte(base, comptes.lea);
    const lea = (await base.query<{ univers: string; nombre: number }>("select univers, nombre::int from public.univers_libres()")).rows;
    expect(lea).toEqual([{ univers: "Musique", nombre: 2 }, { univers: "Cuisine", nombre: 1 }]);
    await commeVisiteur(base);
    const lyon = (await base.query<{ univers: string }>("select univers from public.univers_libres('lyon')")).rows;
    expect(lyon.map((r) => r.univers)).toEqual(["Échecs"]);
  });
});
