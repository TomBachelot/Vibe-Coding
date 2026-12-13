import { describe, expect, test } from "vitest";
import { adresseFiltres, lireFiltres } from "../src/lib/filtres";
import { ilYa } from "../src/lib/temps";

describe("filtres de la liste (lus dans l'adresse)", () => {
  test("sans filtre : tout", () => {
    expect(lireFiltres({})).toEqual({ type: null, categorie: null });
  });

  test("type et catégorie de la liste fermée", () => {
    expect(lireFiltres({ type: "cherche", categorie: "photo" })).toEqual({ type: "cherche", categorie: "photo" });
  });

  test.each([
    [{ type: "vend" }],
    [{ categorie: "Photo" }],
    [{ categorie: "' or 1=1 --" }],
    [{ type: ["propose", "cherche"] }],
  ])("une valeur hors liste ou bricolée est ignorée (%o)", (recherche) => {
    expect(lireFiltres(recherche as Record<string, string | string[]>)).toEqual({ type: null, categorie: null });
  });

  test("adresse d'un filtre : garde l'autre, retire le filtre à « tout »", () => {
    expect(adresseFiltres({ type: "cherche", categorie: null })).toBe("/annonces?type=cherche");
    expect(adresseFiltres({ type: "cherche", categorie: "photo" })).toBe("/annonces?type=cherche&categorie=photo");
    expect(adresseFiltres({ type: null, categorie: null })).toBe("/annonces");
  });
});

describe("durée écoulée, en mots", () => {
  const maintenant = new Date("2026-11-02T12:00:00Z");
  test.each([
    ["2026-11-02T11:59:40Z", "à l’instant"],
    ["2026-11-02T11:55:00Z", "il y a 5 min"],
    ["2026-11-02T09:00:00Z", "il y a 3 h"],
    ["2026-11-01T10:00:00Z", "hier"],
    ["2026-10-29T12:00:00Z", "il y a 4 j"],
    ["2026-09-01T12:00:00Z", "le 1er septembre"],
    ["2026-09-15T12:00:00Z", "le 15 septembre"],
  ])("%s → « %s »", (date, attendu) => {
    expect(ilYa(new Date(date), maintenant)).toBe(attendu);
  });
});
