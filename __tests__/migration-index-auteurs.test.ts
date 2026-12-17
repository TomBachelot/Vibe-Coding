// @vitest-environment node
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, creerBase, lireMigration } from "./outils/base";

// Check-up du 17/12 : les clés étrangères avis.auteur et invitations.auteur ont leur index (suppression d'un compte),
// et la migration n'ajoute que des index.
const MIGRATION = "20261218120000_index_auteurs.sql";
let base: PGlite;

beforeAll(async () => {
  base = await creerBase();
  await commeAdministrateur(base);
}, 60_000);

describe("index des auteurs", () => {
  test("avis.auteur et invitations.auteur sont indexés", async () => {
    const { rows } = await base.query<{ indexname: string; indexdef: string }>(
      "select indexname, indexdef from pg_indexes where schemaname = 'public' and indexname in ('avis_auteur', 'invitations_auteur') order by indexname",
    );
    expect(rows.map((r) => r.indexname)).toEqual(["avis_auteur", "invitations_auteur"]);
    expect(rows[0].indexdef).toMatch(/\(auteur\)/);
    expect(rows[1].indexdef).toMatch(/\(auteur\)/);
  });

  test("la migration ne fait qu'ajouter des index, et se rejoue sans erreur", async () => {
    const sql = lireMigration(MIGRATION).replace(/--.*$/gm, "");
    expect(sql.trim().split(";").filter((s) => s.trim()).every((s) => /^\s*create index if not exists /i.test(s))).toBe(true);
    await expect(base.exec(lireMigration(MIGRATION))).resolves.toBeDefined();
  });
});
