import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// B2 : styles ajoutés à la fin de la charte unique (élément validé), sans toucher aux règles précédentes
const charte = readFileSync(join(__dirname, "../src/app/globals.css"), "utf8");
const REPERE = "\n/* === Ajouts B2";
const debut = charte.indexOf(REPERE);
const ajout = charte.slice(debut);

// Empreinte de la charte telle que validée avant B2 (sauvegarde 2ec0304)
const EMPREINTE_AVANT_B2 = "f06ed5b5ab71945613759a1f90eff7940a1309f306bd73885fbc785f4c5457f6";

const SOMBRE: Record<string, string> = {
  feuille: "#182D20",
  "sur-feuille": "#F3F6F1",
  "sur-feuille-doux": "#B3C6B1",
  "feuille-accent": "#C4E5BC",
  "feuille-erreur": "#FF9A8B",
  "feuille-champ": "#0F1F16",
  "feuille-trait": "#6E9472",
};
const CLAIR: Record<string, string> = {
  feuille: "#FFFFFF",
  "sur-feuille": "#13231A",
  "sur-feuille-doux": "#4A5A4E",
  "feuille-accent": "#3B6145",
  "feuille-erreur": "#B42318",
  "feuille-champ": "#FFFFFF",
  "feuille-trait": "#5B7A60",
};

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

describe("charte : ajouts du formulaire « Publier une annonce » (B2)", () => {
  test("les règles validées avant B2 sont inchangées, au caractère près", () => {
    expect(debut).toBeGreaterThan(0);
    expect(createHash("sha256").update(charte.slice(0, debut)).digest("hex")).toBe(EMPREINTE_AVANT_B2);
  });

  test("les couleurs de référence sont bien celles de la charte (sombre et clair)", () => {
    for (const [nom, valeur] of Object.entries(SOMBRE)) expect(charte, nom).toMatch(new RegExp(`--color-${nom}:\\s*${valeur};`, "i"));
    expect(charte).toMatch(/--color-feuille-accent:\s*var\(--color-vert\)/);
    expect(charte).toMatch(/--color-feuille:\s*var\(--color-blanc\)/);
  });

  test("le bloc ajouté n'utilise que les couleurs de la charte, jamais une valeur écrite en dur", () => {
    expect(ajout).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
  });

  test.each([
    ["sombre", SOMBRE],
    ["clair", CLAIR],
  ])("thème %s : pastille choisie, pastille libre, compteur et erreur se lisent (4,5:1 texte, 3:1 bord)", (_theme, c) => {
    expect(contraste(c.feuille, c["feuille-accent"])).toBeGreaterThanOrEqual(4.5);
    expect(contraste(c["sur-feuille"], c["feuille-champ"])).toBeGreaterThanOrEqual(4.5);
    expect(contraste(c["feuille-trait"], c.feuille)).toBeGreaterThanOrEqual(3);
    expect(contraste(c["sur-feuille-doux"], c.feuille)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(c["feuille-erreur"], c.feuille)).toBeGreaterThanOrEqual(4.5);
  });

  test("pastille assez haute pour le doigt, choix signalé par une coche (jamais la couleur seule), focus clavier visible", () => {
    const pastille = ajout.match(/\.choix > span\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(Number(pastille.match(/min-height:\s*(\d+)px/)?.[1])).toBeGreaterThanOrEqual(44);
    expect(ajout).toMatch(/\.choix input:checked \+ span > svg\s*\{\s*display:\s*block;/);
    expect(ajout).toMatch(/\.choix input:focus-visible \+ span\s*\{[^}]*outline:\s*3px solid var\(--color-citron\)/);
  });

  test("mouvement réduit : la pastille change d'un coup", () => {
    expect(ajout).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.choix > span\s*\{\s*transition:\s*none;/);
  });
});
