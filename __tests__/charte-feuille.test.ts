import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Feuille selon le thème : vert nuit en thème sombre, blanche en thème clair (toutes les feuilles :
// formulaires, pages « Bientôt », fenêtre « Comment ça marche »). En clair, rien ne change.
const racine = join(__dirname, "..");
const charte = readFileSync(join(racine, "src/app/globals.css"), "utf8");
const blocClair = charte.match(/\n:root\[data-theme="clair"\]\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";

function couleur(nom: string): string {
  const trouve = charte.match(new RegExp(`--color-${nom}:\\s*(#[0-9a-fA-F]{6})\\s*;`));
  if (!trouve) throw new Error(`La couleur --color-${nom} manque dans la charte`);
  return trouve[1].toUpperCase();
}

function resoudre(valeur: string): string {
  const renvoi = valeur.match(/^var\(--color-([\w-]+)\)$/);
  if (renvoi) return couleur(renvoi[1]);
  if (!/^#[0-9a-fA-F]{6}$/.test(valeur)) throw new Error(`Valeur inattendue : ${valeur}`);
  return valeur.toUpperCase();
}

const sombre = (nom: string) => couleur(nom);
function clair(nom: string): string {
  const trouve = blocClair.match(new RegExp(`--color-${nom}:\\s*([^;]+);`));
  if (!trouve) throw new Error(`--color-${nom} n'est pas redéfinie dans le thème clair`);
  return resoudre(trouve[1].trim());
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

const regle = (selecteur: string) => charte.match(new RegExp(`\\n\\s*${selecteur}\\s*\\{([^}]*)\\}`))?.[1] ?? "";

const THEMES = { sombre, clair };

describe("charte : la feuille suit le thème", () => {
  test("en clair, la feuille reste exactement celle validée (blanche, texte encre, champs et erreurs inchangés)", () => {
    const attendus: [string, string][] = [
      ["feuille", "blanc"],
      ["sur-feuille", "encre"],
      ["sur-feuille-doux", "texte-doux"],
      ["feuille-accent", "vert"],
      ["feuille-ok", "vert"],
      ["feuille-erreur", "erreur"],
      ["feuille-champ", "blanc"],
      ["feuille-trait", "champ-bord"],
      ["feuille-filet", "bordure"],
      ["feuille-bord", "bordure-forte"],
      ["feuille-surface", "surface-douce"],
    ];
    for (const [role, avant] of attendus) expect(clair(role), role).toBe(couleur(avant));
  });

  test("en sombre, la feuille est un noir doux (gris neutre du site de l'ESP) : foncée, sans être noire", () => {
    const fond = sombre("feuille");
    expect(luminance(fond)).toBeLessThan(0.03);
    const [r, v, b] = [1, 3, 5].map((i) => parseInt(fond.slice(i, i + 2), 16));
    expect(Math.max(r, v, b) - Math.min(r, v, b)).toBeLessThanOrEqual(4);
    expect(fond).not.toBe("#000000");
  });

  test("chaque texte posé sur la feuille est contrasté à 4,5:1 minimum, dans les deux thèmes", () => {
    for (const [theme, c] of Object.entries(THEMES)) {
      for (const texte of ["sur-feuille", "sur-feuille-doux", "feuille-accent", "feuille-ok", "feuille-erreur"]) {
        expect(contraste(c(texte), c("feuille")), `${theme} : ${texte}`).toBeGreaterThanOrEqual(4.5);
      }
      // Ce qu'on tape dans un champ, et l'icône d'un bouton rond posé sur la feuille
      expect(contraste(c("sur-feuille"), c("feuille-champ")), `${theme} : saisie`).toBeGreaterThanOrEqual(4.5);
      expect(contraste(c("sur-feuille"), c("feuille-surface")), `${theme} : bouton rond`).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("le bord des champs se voit sur la feuille, dans les deux thèmes (3:1 minimum, WCAG 1.4.11)", () => {
    for (const [theme, c] of Object.entries(THEMES)) {
      expect(contraste(c("feuille-trait"), c("feuille")), theme).toBeGreaterThanOrEqual(3);
    }
  });

  test("les feuilles, les champs, les messages et les liens passent par ces rôles", () => {
    for (const selecteur of ["\\.feuille", "\\.modale"]) {
      expect(regle(selecteur), selecteur).toMatch(/background:\s*var\(--color-feuille\)/);
      expect(regle(selecteur), selecteur).toMatch(/color:\s*var\(--color-sur-feuille\)/);
    }
    expect(regle("\\.champ")).toMatch(/background:\s*var\(--color-feuille-champ\)/);
    expect(regle("\\.aide-champ")).toMatch(/color:\s*var\(--color-sur-feuille-doux\)/);
    expect(regle("\\.regles-mdp")).toMatch(/color:\s*var\(--color-sur-feuille-doux\)/);
    expect(regle('\\.regles-mdp > li\\[data-ok="true"\\]')).toMatch(/color:\s*var\(--color-feuille-ok\)/);
    expect(regle("\\.erreur-champ")).toMatch(/color:\s*var\(--color-feuille-erreur\)/);
    expect(regle("\\.message-erreur")).toMatch(/var\(--color-feuille-erreur\)/);
    expect(regle("\\.message-erreur")).toMatch(/color:\s*var\(--color-sur-feuille\)/);
    expect(regle("\\.bouton-afficher")).toMatch(/color:\s*var\(--color-feuille-accent\)/);
    expect(regle("\\.lien-feuille")).toMatch(/color:\s*var\(--color-feuille-accent\)/);
    expect(regle("\\.lien-feuille:hover")).toMatch(/color:\s*var\(--color-sur-feuille\)/);
  });

  test("en sombre, le bord de la feuille est marqué d'un liseré clair ; en clair, rien ne change", () => {
    expect(regle("\\.feuille")).toMatch(/box-shadow:\s*var\(--feuille-reflet\)/);
    const sombreBloc = charte.match(/\n:root\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(sombreBloc).toMatch(/--feuille-reflet:\s*inset/);
    expect(blocClair).toMatch(/--feuille-reflet:\s*0 0 #0000;/);
  });

  test("aucun écran posé sur une feuille n'utilise les couleurs réservées à la feuille blanche", () => {
    for (const fichier of ["src/app/inscription/FormulaireInscription.tsx", "src/components/Bientot.tsx", "src/components/ModaleEtapes.tsx"]) {
      const code = readFileSync(join(racine, fichier), "utf8");
      expect(code, fichier).not.toMatch(/\b(text-texte-doux|text-encre|text-vert|bg-blanc|bg-surface-douce|border-bordure(-forte)?)\b/);
    }
  });
});
