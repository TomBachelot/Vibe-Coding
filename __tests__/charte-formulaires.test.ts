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
    expect(couleur("champ-bord")).toBe("#767676");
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

  // Bloc des réglages du téléphone pour le formulaire compact
  const telephone = charte.match(/\/\* Téléphone : formulaire[^*]*\*\/\s*@media \(max-width: 47\.99rem\)\s*\{([\s\S]*?)\n  \}/)?.[1] ?? "";
  const regleTel = (selecteur: string) => telephone.match(new RegExp(`${selecteur}\\s*\\{([^}]*)\\}`))?.[1] ?? "";

  test("sur téléphone, la place libre écarte les blocs (8 px, jusqu'à 32 px) ; rien de tout cela sur ordinateur", () => {
    expect(regleTel("\\.form-compact")).toMatch(/gap:\s*8px/);
    // Espaces élastiques entre les blocs : ils prennent la place libre, 24 px au plus (8 + 24 = 32 px)
    const espace = regleTel("\\.espace-tel");
    expect(espace).toMatch(/display:\s*block/);
    expect(Number(espace.match(/flex:\s*(\d+) 1 0/)?.[1])).toBeGreaterThan(0);
    expect(espace).toMatch(/max-height:\s*24px/);
    // Ordinateur : les espaces n'existent pas, la version validée ne bouge pas
    expect(charte.match(/\n  \.espace-tel\s*\{([^}]*)\}/)?.[1] ?? "").toMatch(/display:\s*none/);
  });

  test("avec des messages d'erreur, les blocs se resserrent pour que tout reste visible", () => {
    const erreurs = charte.match(/\.form-compact:has\(\.erreur-champ, \.message-erreur\)\s*\{([^}]*)\}/)?.[1] ?? "";
    const serre = erreurs.match(/gap:\s*clamp\((\d+)px,.*,\s*(\d+)px\)/);
    expect(Number(serre?.[2])).toBeLessThanOrEqual(24);
  });

  test("sur téléphone, un libellé est à 8 px de son champ (6 px sur un très petit écran)", () => {
    const bloc = regleTel("\\.champ-bloc").match(/gap:\s*clamp\((\d+)px,.*svh.*,\s*(\d+)px\)/);
    expect(Number(bloc?.[1])).toBeGreaterThanOrEqual(6);
    expect(Number(bloc?.[2])).toBeGreaterThanOrEqual(8);
  });

  test("sur téléphone, « J'ai déjà un compte » est juste sous le bouton et « Confidentialité » tout en bas", () => {
    const liens = regleTel("\\.liens-bas");
    expect(liens).toMatch(/flex-direction:\s*column/);
    expect(liens).toMatch(/align-items:\s*center/);
    expect(liens).toMatch(/flex-grow:\s*1/);
    // 8 px d'écart + 4 px : le texte du lien est à 24 px du bouton (sa zone de 44 px le centre)
    expect(liens).toMatch(/padding-top:\s*4px/);
    expect(regleTel("\\.liens-bas > :last-child")).toMatch(/margin-top:\s*auto/);
  });

  test("sur téléphone, avec des messages d'erreur, tout se resserre et les liens passent côte à côte (rien à faire défiler)", () => {
    const erreurs = (sel: string) => telephone.match(new RegExp(`\\.form-compact:has\\(\\.erreur-champ, \\.message-erreur\\) ${sel}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
    expect(erreurs("\\.champ-bloc")).toMatch(/gap:\s*4px/);
    expect(erreurs("\\.liens-bas")).toMatch(/flex-direction:\s*row/);
    expect(erreurs("\\.liens-bas > :last-child")).toMatch(/margin-top:\s*0/);
  });

  test("sur un écran trop court pour les empiler, les deux liens restent côte à côte sous le bouton (sans défilement)", () => {
    const court = charte.match(/@media \(max-width: 47\.99rem\) and \(max-height: 599\.98px\), \(max-width: 22\.49rem\) and \(max-height: 659\.98px\)\s*\{([\s\S]*?)\n  \}/)?.[1] ?? "";
    expect(court.match(/\.liens-bas\s*\{([^}]*)\}/)?.[1] ?? "").toMatch(/flex-direction:\s*row/);
    expect(court.match(/\.liens-bas > :last-child\s*\{([^}]*)\}/)?.[1] ?? "").toMatch(/margin-top:\s*0/);
  });

  test("les blocs du formulaire s'écartent quand l'écran est plus haut (jusqu'à 24 px), sans jamais se coller (8 px)", () => {
    const compact = charte.match(/\.form-compact\s*\{([^}]*)\}/)?.[1] ?? "";
    const ecart = compact.match(/gap:\s*clamp\((\d+)px,.*svh.*,\s*(\d+)px\)/);
    expect(Number(ecart?.[1])).toBeGreaterThanOrEqual(8);
    expect(Number(ecart?.[2])).toBeGreaterThanOrEqual(24);
  });
});

describe("formulaire qui évolue", () => {
  const charteForm = readFileSync(join(__dirname, "../src/app/globals.css"), "utf8");
  test("mot de passe bon et erreurs ailleurs : ses règles se replient (la coche suffit), pour tenir sans défiler", () => {
    expect(charteForm).toMatch(/\.form-compact:has\(\.erreur-champ, \.message-erreur\) \.champ-bloc\[data-ok="true"\] \.regles-mdp\s*\{[^}]*display:\s*none/);
  });
});
