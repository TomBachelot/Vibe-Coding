import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const charte = readFileSync(join(__dirname, "../src/app/globals.css"), "utf8");

function couleur(nom: string): string {
  const trouve = charte.match(new RegExp(`--color-${nom}:\\s*(#[0-9a-fA-F]{6})\\s*;`));
  if (!trouve) throw new Error(`La couleur --color-${nom} manque dans la charte`);
  return trouve[1].toUpperCase();
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contraste = (a: string, b: string) => {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};

describe("charte : champs de formulaire et erreurs (A4)", () => {
  test("le bord des champs reprend celui de la charte et se voit sur la feuille blanche (3:1 minimum, WCAG 1.4.11)", () => {
    expect(couleur("champ-bord")).toBe("#5B7A60");
    expect(contraste(couleur("champ-bord"), couleur("blanc"))).toBeGreaterThanOrEqual(3);
  });

  test("la couleur des erreurs se lit sur la feuille blanche (4,5:1 minimum)", () => {
    expect(couleur("erreur")).toBe("#B42318");
    expect(contraste(couleur("erreur"), couleur("blanc"))).toBeGreaterThanOrEqual(4.5);
  });

  test("un champ est assez haut pour le doigt (44 px au moins) et utilise les couleurs de la feuille (selon le thème)", () => {
    const champ = charte.match(/\.champ\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(Number(champ.match(/min-height:\s*(\d+)px/)?.[1])).toBeGreaterThanOrEqual(44);
    // En clair, feuille-trait = champ-bord et sur-feuille = encre (vérifié dans charte-feuille.test.ts)
    expect(champ).toMatch(/border:\s*1\.5px solid var\(--color-feuille-trait\)/);
    expect(champ).toMatch(/color:\s*var\(--color-sur-feuille\)/);
  });

  test("formulaire compact : les espacements suivent la hauteur visible, et un champ garde 44 px au moins", () => {
    const compact = charte.match(/\.form-compact\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(compact).toMatch(/gap:\s*clamp\([^)]*svh[^)]*\)/);
    const champ = charte.match(/\.form-compact \.champ\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(Number(champ.match(/min-height:\s*clamp\((\d+)px/)?.[1])).toBeGreaterThanOrEqual(44);
  });

  test("le mot TROKÉO du panneau d'inscription est immobile (pas de bouton pause sur cette page, WCAG 2.2.2)", () => {
    const mot = charte.match(/\.mot-panneau\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(mot).toMatch(/animation:\s*none/);
  });

  test("un champ en erreur change de bord (en plus du message, jamais la couleur seule)", () => {
    // En clair, feuille-erreur = erreur (vérifié dans charte-feuille.test.ts)
    expect(charte).toMatch(/\.champ\[aria-invalid="true"\]\s*\{[^}]*border-color:\s*var\(--color-feuille-erreur\)/);
  });

  test("téléphone : les liens du bas descendent en bas de la feuille, à distance du bouton", () => {
    const compact = charte.match(/\.form-compact\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(compact).toMatch(/flex-grow:\s*1/);
    const liens = charte.match(/\.liens-bas\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(liens).toMatch(/margin-top:\s*auto/);
    expect(liens).toMatch(/padding-top:\s*clamp\(/);
  });

  test("sur téléphone, la place libre écarte davantage les blocs (jusqu'à 36 px) ; avec des erreurs, ils se resserrent", () => {
    const telephone = charte.match(/@media \(max-width: 47\.99rem\)\s*\{\s*\.form-compact\s*\{([^}]*)\}/)?.[1] ?? "";
    const ecart = telephone.match(/gap:\s*clamp\((\d+)px,.*svh.*,\s*(\d+)px\)/);
    expect(Number(ecart?.[1])).toBeGreaterThanOrEqual(8);
    expect(Number(ecart?.[2])).toBeGreaterThanOrEqual(32);
    const erreurs = charte.match(/\.form-compact:has\(\.erreur-champ, \.message-erreur\)\s*\{([^}]*)\}/)?.[1] ?? "";
    const serre = erreurs.match(/gap:\s*clamp\((\d+)px,.*,\s*(\d+)px\)/);
    expect(Number(serre?.[2])).toBeLessThanOrEqual(24);
  });

  test("les blocs du formulaire s'écartent quand l'écran est plus haut (jusqu'à 24 px), sans jamais se coller (8 px)", () => {
    const compact = charte.match(/\.form-compact\s*\{([^}]*)\}/)?.[1] ?? "";
    const ecart = compact.match(/gap:\s*clamp\((\d+)px,.*svh.*,\s*(\d+)px\)/);
    expect(Number(ecart?.[1])).toBeGreaterThanOrEqual(8);
    expect(Number(ecart?.[2])).toBeGreaterThanOrEqual(24);
  });
});
