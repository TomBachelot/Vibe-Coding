// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  ANNONCES_OUVERTES_MAX,
  CATEGORIES,
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  STATUTS_ANNONCE,
  TITRE_MAX,
  TITRE_MIN,
  TYPES_ANNONCE,
} from "../src/lib/annonces";

// Les listes et limites de l'appli (src/lib/annonces.ts) doivent être celles de la base (migration B1)
const dossier = join(__dirname, "../supabase/migrations");
const sql = readFileSync(join(dossier, readdirSync(dossier).find((f) => f.endsWith("_annonces.sql"))!), "utf8");
const liste = (ids: readonly string[]) => ids.map((id) => `'${id}'`).join(", ");

describe("listes fermées des annonces : l'appli et la base disent la même chose", () => {
  test("les 7 catégories de la fiche, avec leurs libellés, dans l'ordre", () => {
    expect(CATEGORIES.map((c) => c.libelle)).toEqual(["Photo", "Vidéo", "Dev", "Community management", "Logement/coloc", "Covoiturage", "Autre"]);
    expect(sql).toContain(`categorie in (${liste(CATEGORIES.map((c) => c.id))})`);
  });

  test("identifiants des catégories en ASCII, utilisables tels quels dans une adresse", () => {
    for (const { id } of CATEGORIES) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  test("les deux types et les trois statuts", () => {
    expect(TYPES_ANNONCE.map((t) => t.libelle)).toEqual(["Je propose", "Je cherche"]);
    expect(sql).toContain(`type in (${liste(TYPES_ANNONCE.map((t) => t.id))})`);
    expect(sql).toContain(`statut in (${liste(STATUTS_ANNONCE)})`);
  });

  test("les mêmes limites de longueur et d'annonces ouvertes", () => {
    expect([TITRE_MIN, TITRE_MAX, DESCRIPTION_MIN, DESCRIPTION_MAX, ANNONCES_OUVERTES_MAX]).toEqual([5, 80, 20, 1000, 10]);
    expect(sql).toContain(`char_length(titre) between ${TITRE_MIN} and ${TITRE_MAX}`);
    expect(sql).toContain(`char_length(description) between ${DESCRIPTION_MIN} and ${DESCRIPTION_MAX}`);
    expect(sql).toContain(`>= ${ANNONCES_OUVERTES_MAX} then`);
  });
});
