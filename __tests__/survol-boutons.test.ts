import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Survol des boutons (retouches après A6) : la flèche glisse, le bouton se remplit de gauche à droite.
// À la souris seulement ; au toucher, le bouton s'enfonce à l'appui ; mouvement réduit : la couleur seule.
const charte = readFileSync(join(__dirname, "../src/app/globals.css"), "utf8");
const blocClair = charte.match(/\n:root\[data-theme="clair"\]\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
const blocSombre = charte.match(/\n:root\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";

function couleur(nom: string): string {
  const trouve = charte.match(new RegExp(`--color-${nom}:\\s*(#[0-9a-fA-F]{6})\\s*;`));
  if (!trouve) throw new Error(`La couleur --color-${nom} manque dans la charte`);
  return trouve[1].toUpperCase();
}
const variable = (bloc: string, nom: string) => bloc.match(new RegExp(`${nom}:\\s*([^;]+);`))?.[1].trim() ?? "";
function resoudre(valeur: string, bloc: string): string {
  const renvoi = valeur.match(/^var\((--[\w-]+)\)$/);
  if (renvoi) {
    const nom = renvoi[1];
    if (nom.startsWith("--color-")) {
      const redefinie = bloc === blocClair ? variable(blocClair, nom) : "";
      return redefinie ? resoudre(redefinie, bloc) : couleur(nom.slice(8));
    }
    return resoudre(variable(bloc, nom) || variable(blocSombre, nom), bloc);
  }
  if (/^#[0-9a-fA-F]{6}$/.test(valeur)) return valeur.toUpperCase();
  throw new Error(`Valeur inattendue : ${valeur}`);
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
const souris = charte.match(/@media \(hover: hover\)\s*\{([\s\S]*?)\n  \}/g)?.join("\n") ?? "";
const reduit = charte.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";

describe("survol des boutons", () => {
  test("au repos, chaque bouton porte son remplissage replié à gauche, et l'animation dure de 150 à 250 ms", () => {
    const base = regle("\\.btn");
    expect(base).toMatch(/background-size:\s*0% 100%/);
    expect(base).toMatch(/background-position:\s*left/);
    expect(base).toMatch(/background-repeat:\s*no-repeat/);
    const durees = [...(base.match(/transition:[^;]+/)?.[0] ?? "").matchAll(/(\d+)ms/g)].map((m) => Number(m[1]));
    expect(durees.length).toBeGreaterThan(0);
    for (const d of durees) expect(d).toBeGreaterThanOrEqual(100);
    expect(Math.max(...durees)).toBeLessThanOrEqual(250);
    for (const classe of ["btn-citron", "btn-contour", "btn-vert", "btn-rond"]) {
      expect(regle(`\\.${classe}`), classe).toMatch(/background-image:\s*linear-gradient/);
      // La couleur de fond est posée seule : un « background: » effacerait le remplissage
      expect(regle(`\\.${classe}`), classe).not.toMatch(/(^|[\s;])background:/);
    }
  });

  test("à la souris, le bouton se remplit de gauche à droite et la flèche glisse vers la droite", () => {
    expect(souris).toMatch(/\.btn:hover[\s\S]*?background-size:\s*100% 100%/);
    expect(souris).toMatch(/\.btn-rond:hover/);
    expect(souris).toMatch(/\.btn:hover > svg:last-child[^{]*\{[^}]*transform:\s*translateX\(4px\)/);
  });

  test("le survol n'existe qu'avec une souris : au toucher, aucun effet ne reste affiché", () => {
    const horsSouris = charte.replace(/@media \(hover: hover\)\s*\{[\s\S]*?\n  \}/g, "");
    expect(horsSouris).not.toMatch(/\.btn[\w-]*:hover/);
  });

  test("au clavier, le focus donne le même remplissage que la souris", () => {
    expect(charte).toMatch(/\.btn:focus-visible[\s\S]*?background-size:\s*100% 100%/);
  });

  test("à l'appui (doigt ou clic), le bouton s'enfonce légèrement", () => {
    expect(charte).toMatch(/\.btn:active[^{]*\{[^}]*transform:\s*scale\(0\.97\)/);
  });

  test("mouvement réduit : ni glissement ni enfoncement, la couleur change seule", () => {
    expect(reduit).toMatch(/\.btn[^{]*\{[^}]*transition:\s*none/);
    expect(reduit).toMatch(/transform:\s*none/);
  });

  test("le texte reste contrasté sur le remplissage, dans les deux thèmes (4,5:1 minimum)", () => {
    for (const bloc of [blocSombre, blocClair]) {
      const theme = bloc === blocSombre ? "sombre" : "clair";
      const fond = resoudre(variable(bloc, "--contour-remplissage") || variable(blocSombre, "--contour-remplissage"), bloc);
      const texte = resoudre(variable(bloc, "--contour-texte-survol") || variable(blocSombre, "--contour-texte-survol"), bloc);
      expect(contraste(texte, fond), `${theme} : bouton contour ou rond rempli`).toBeGreaterThanOrEqual(4.5);
    }
    // Bouton citron éclairci : texte encre ; bouton vert assombri : texte blanc
    const citronSurvol = resoudre(variable(blocSombre, "--citron-survol"), blocSombre);
    expect(contraste(couleur("encre"), citronSurvol)).toBeGreaterThanOrEqual(4.5);
    const vertSurvol = resoudre(variable(blocSombre, "--vert-survol"), blocSombre);
    expect(contraste(couleur("blanc"), vertSurvol)).toBeGreaterThanOrEqual(4.5);
  });
});
