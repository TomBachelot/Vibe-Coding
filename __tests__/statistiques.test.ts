import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// D8 : statistiques sans cookie (Vercel Web Analytics), sur toutes les pages, annoncées dans Confidentialité.
const racine = join(__dirname, "..");
const lire = (fichier: string) => readFileSync(join(racine, fichier), "utf8");

describe("statistiques sans cookie (D8)", () => {
  test("le composant de Vercel Web Analytics est dans le gabarit commun à toutes les pages", () => {
    const gabarit = lire("src/app/layout.tsx");
    expect(gabarit).toMatch(/import \{ Analytics \} from "@vercel\/analytics\/next";/);
    expect(gabarit).toMatch(/<Analytics \/>/);
  });

  test("la dépendance est fixée à une version précise (acceptée le 08/11)", () => {
    const paquet = JSON.parse(lire("package.json")) as { dependencies: Record<string, string> };
    expect(paquet.dependencies["@vercel/analytics"]).toMatch(/^\d+\.\d+\.\d+$/);
    // IA maison (19/11) : plus de dépendance Anthropic ; unpdf (acceptée le 19/11) lit le texte des CV
    expect(paquet.dependencies["@anthropic-ai/sdk"]).toBeUndefined();
    expect(paquet.dependencies.unpdf).toMatch(/^\d+\.\d+\.\d+$/);
  });

  test("aucun cookie déposé par les statistiques : la page Confidentialité le dit", () => {
    expect(lire("src/app/confidentialite/page.tsx")).toMatch(/Statistiques sans cookie/);
  });
});
