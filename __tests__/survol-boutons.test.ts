import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Survol des boutons : refait le 05/11 (le bouton s'éclaire en fondu, se soulève, un reflet le traverse, la
// flèche glisse). À la souris seulement ; au toucher, le bouton s'enfonce à l'appui ; mouvement réduit : la couleur seule.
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
// Bloc des boutons refait le 05/11 (à ta demande : le remplissage jaune qui balayait le bouton était trop rapide)
const bloc = charte.slice(charte.indexOf("/* === Boutons, navigation de l'accueil et campus"));
const sourisSeule = bloc.match(/@media \(hover: hover\)\s*\{([\s\S]*?)\n  \}/)?.[1] ?? "";
const sourisMouvement = bloc.match(/@media \(hover: hover\) and \(prefers-reduced-motion: no-preference\)\s*\{([\s\S]*?)\n  \}/)?.[1] ?? "";
const clavierMouvement = bloc.match(/@media \(prefers-reduced-motion: no-preference\)\s*\{([\s\S]*?)\n  \}/)?.[1] ?? "";
const reduitBloc = bloc.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n  \}/)?.[1] ?? "";
const reduit = charte.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";

describe("survol des boutons (refait le 05/11)", () => {
  test("plus de remplissage qui balaie le bouton : à la souris et au clavier, la couleur change en fondu (300 ms)", () => {
    expect(sourisSeule).toMatch(/\.btn:hover,[\s\S]*?background-size:\s*0% 100%/);
    expect(bloc).toMatch(/\.btn:focus-visible,[\s\S]*?background-size:\s*0% 100%/);
    expect(regle("\\.btn,\\s*\\.btn-rond")).toMatch(/background-color 300ms/);
    // Action principale : elle garde son jaune (le reflet s'y voit) et s'entoure d'un halo jaune
    expect(sourisSeule).toMatch(/\.btn-citron:hover\s*\{[^}]*box-shadow:[^;]*var\(--color-citron\)/);
    expect(sourisSeule).toMatch(/\.btn-contour:hover,\s*\.btn-rond:hover\s*\{[^}]*border-color:\s*var\(--contour-survol\)/);
  });

  test("à la souris, s'il peut bouger, le bouton se soulève, un reflet le traverse une fois (sans se presser) et la flèche glisse", () => {
    expect(sourisMouvement).toMatch(/\.btn:hover\s*\{[^}]*transform:\s*translateY\(-3px\)/);
    const reflet = sourisMouvement.match(/\.btn:hover::after\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(reflet).toMatch(/translateX\(130%\)/);
    expect(Number(reflet.match(/(\d+)ms/)?.[1])).toBeGreaterThanOrEqual(600);
    expect(regle("\\.btn::after")).toMatch(/translateX\(-130%\)/);
    expect(charte).toMatch(/\.btn:hover > svg:last-child[^{]*\{[^}]*transform:\s*translateX\(4px\)/);
  });

  test("le survol n'existe qu'avec une souris : au toucher, aucun effet ne reste affiché", () => {
    const horsSouris = charte.replace(/@media \(hover: hover\)[^{]*\{[\s\S]*?\n  \}/g, "");
    expect(horsSouris).not.toMatch(/\.btn[\w-]*:hover/);
  });

  test("au clavier, le focus donne le même effet que la souris", () => {
    expect(clavierMouvement).toMatch(/\.btn:focus-visible\s*\{[^}]*translateY\(-3px\)/);
    expect(clavierMouvement).toMatch(/\.btn:focus-visible::after\s*\{[^}]*translateX\(130%\)/);
    expect(bloc).toMatch(/\.btn-citron:focus-visible\s*\{[^}]*box-shadow:[^;]*var\(--color-citron\)/);
  });

  test("à l'appui (doigt ou clic), le bouton s'enfonce légèrement", () => {
    expect(charte).toMatch(/\.btn:active[^{]*\{[^}]*transform:\s*scale\(0\.97\)/);
  });

  test("mouvement réduit : ni reflet, ni soulèvement, ni enfoncement ; la couleur change seule", () => {
    expect(reduit).toMatch(/\.btn[^{]*\{[^}]*transition:\s*none/);
    expect(reduitBloc).toMatch(/\.btn::after\s*\{\s*display:\s*none/);
    expect(reduitBloc).toMatch(/transform:\s*none/);
    expect(reduitBloc).not.toMatch(/transform 360ms/);
  });

  test("le texte reste contrasté sur le bouton éclairé, dans les deux thèmes (4,5:1 minimum)", () => {
    const citronSurvol = resoudre(variable(blocSombre, "--citron-survol"), blocSombre);
    expect(contraste(couleur("encre"), citronSurvol)).toBeGreaterThanOrEqual(4.5);
    const vertSurvol = resoudre(variable(blocSombre, "--vert-survol"), blocSombre);
    expect(contraste(couleur("blanc"), vertSurvol)).toBeGreaterThanOrEqual(4.5);
    // Bouton contour éclairé : son texte garde la couleur posée sur le fond de la carte
    for (const bloc of [blocSombre, blocClair]) {
      const fond = resoudre(variable(bloc, "--color-carte-4") || "var(--color-carte-4)", bloc);
      const texte = resoudre(variable(bloc, "--color-sur-fond") || "var(--color-sur-fond)", bloc);
      expect(contraste(texte, fond)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
