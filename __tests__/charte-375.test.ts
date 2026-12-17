import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Check-up en ligne du 17/12 : à 375 px, Publier (glissement de l'étape) et Mes demandes (trois onglets avec leurs
// nombres) élargissaient l'écran du téléphone. Les règles qui l'empêchent restent en place.
const css = readFileSync(join(__dirname, "../src/app/globals.css"), "utf8");

describe("rien n'élargit l'écran à 375 px", () => {
  test("Publier : la feuille contient le glissement de l'étape", () => {
    expect(css).toMatch(/\.feuille-appli:has\(\.parcours\)\s*\{\s*overflow-x:\s*clip;/);
    expect(css).toMatch(/@keyframes parcours-avant[\s\S]*?translateX\(48px\)/);
  });

  test("Mes demandes : les onglets ne dépassent jamais la feuille", () => {
    expect(css).toMatch(/\.onglets\s*\{\s*max-width:\s*100%;\s*overflow-x:\s*auto;/);
    expect(css).toMatch(/\.onglet:focus-visible\s*\{\s*outline-offset:\s*-3px;/);
  });
});
