import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Boutons : refaits le 05/11 (une famille en verre ; animation « encre » choisie sur la planche d'essais). À la souris seulement ; au toucher, le bouton s'enfonce à l'appui ; mouvement réduit : la couleur seule.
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
// Bloc des boutons refait le 05/11 (à ta demande) : une seule famille de boutons en verre, une seule animation
const bloc = charte.slice(charte.indexOf("/* === Boutons en verre, une seule animation"));
const sourisSeule = bloc.match(/@media \(hover: hover\)[^{]*\{([\s\S]*?)\n  \}/)?.[1] ?? "";
const reduitBloc = bloc.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n  \}/)?.[1] ?? "";
const reduit = charte.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";

describe("boutons en verre et animation « encre » (05/11)", () => {
  test("une seule famille : l'action principale en jaune verni, tous les autres (boutons, ronds, navigation) en verre dépoli", () => {
    expect(bloc.match(/\n  \.btn-citron \{([^}]*)\}/)?.[1]).toMatch(/inset 0 1px 0/);
    const verre = bloc.match(/\.btn-contour,\s*\.btn-rond,\s*\.pilule-nav\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(verre).toMatch(/background-color:\s*var\(--verre-fond\)/);
    expect(verre).toMatch(/backdrop-filter:\s*blur/);
    expect(verre).toMatch(/box-shadow:\s*var\(--verre-reflet\)/);
  });

  test("animation « encre » : la couleur se découpe en cercle depuis le point d'entrée, jusqu'au bord (550 ms, découpage net)", () => {
    const disque = bloc.match(/\.btn::before,\s*\.btn-rond::before,\s*\.pilule-nav::before\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(disque).toMatch(/clip-path:\s*circle\(0 at var\(--x, 50%\) var\(--y, 50%\)\)/);
    expect(disque).toMatch(/transition:\s*clip-path 550ms/);
    expect(sourisSeule).toMatch(/\.btn:hover::before,\s*\.btn-rond:hover::before,\s*\.pilule-nav:hover::before\s*\{[^}]*circle\(var\(--r, 150%\)/);
    expect(bloc).not.toMatch(/\.btn::after/);
    expect(bloc).toMatch(/\.btn,\s*\.btn-rond,\s*\.btn-contour,\s*\.btn-citron,\s*\.btn-vert,\s*\.btn-contour-feuille\s*\{\s*background-image:\s*none/);
  });

  test("le jaune s'emplit de noir (texte jaune), le verre s'emplit de jaune (texte noir), sans liseré qui reste autour", () => {
    expect(bloc).toMatch(/\.btn-citron\s*\{\s*--encre-bouton:\s*var\(--color-encre\)/);
    expect(sourisSeule).toMatch(/\.btn-citron:hover\s*\{[^}]*background-color:\s*var\(--color-encre\)[^}]*color:\s*var\(--color-citron\)[^}]*background-color 0s 500ms/);
    expect(sourisSeule).not.toMatch(/inset 0 0 0 1px/);
    expect(sourisSeule).toMatch(/\.btn-contour:hover,\s*\.btn-rond:hover,\s*\.pilule-nav:hover\s*\{[^}]*background-color:\s*var\(--color-citron\)[^}]*color:\s*var\(--color-encre\)/);
    expect(charte).toMatch(/\.btn:hover > svg:last-child[^{]*\{[^}]*transform:\s*translateX\(4px\)/);
  });

  test("liens jaunes (pied de page, « J'ai déjà un compte ») : texte jaune la nuit, surligné de jaune le jour", () => {
    expect(charte).toMatch(/\.menu-panneau a:hover\s*\{\s*color:\s*var\(--color-citron\)/);
    expect(sourisSeule).toMatch(/\.lien-jaune:hover\s*\{[^}]*color:\s*var\(--color-citron\)/);
    expect(sourisSeule).toMatch(/clair"\] \.lien-jaune:hover\s*\{[^}]*background-color:\s*var\(--color-citron\)[^}]*color:\s*var\(--color-encre\)/);
  });

  test("bouton principal : le jaune s'arrête un pixel avant le bord, l'encre va jusqu'au bord (aucun liseré jaune)", () => {
    expect(charte).toMatch(/\.btn-citron,\s*\.btn-citron\[data-pret="true"\]\s*\{[^}]*border:\s*1px solid transparent;[^}]*background-clip:\s*padding-box/);
    expect(charte).toMatch(/\.btn-citron::before\s*\{\s*inset:\s*-1px;\s*border-radius:\s*inherit/);
  });

  test("bouton principal : ombre neutre, aucun halo jaune autour pendant l'animation", () => {
    const citron = bloc.match(/\n  \.btn-citron \{([^}]*)\}/)?.[1] ?? "";
    expect(citron).not.toMatch(/var\(--color-citron\)/);
  });

  test("le survol n'existe qu'avec une souris : au toucher, aucun effet ne reste affiché", () => {
    const horsSouris = charte.replace(/@media \(hover: hover\)[^{]*\{[\s\S]*?\n  \}/g, "");
    expect(horsSouris).not.toMatch(/\.btn[\w-]*:hover/);
    expect(horsSouris).not.toMatch(/\.pilule-nav:hover/);
  });

  test("au clavier, le bouton garde l'anneau de focus de la charte, sans se remplir (il ne paraît pas bloqué quand une fenêtre lui rend le focus)", () => {
    expect(bloc).not.toMatch(/\.btn[\w-]*:focus-visible::before/);
    expect(bloc).not.toMatch(/\.btn-citron:focus-visible/);
    expect(charte).toMatch(/:focus-visible\s*\{\s*outline:\s*3px solid var\(--color-citron\)/);
  });

  test("à l'appui (doigt ou clic), le bouton s'enfonce légèrement", () => {
    expect(charte).toMatch(/\.btn:active[^{]*\{[^}]*transform:\s*scale\(0\.97\)/);
  });

  test("mouvement réduit : ni cercle qui grandit ni enfoncement ; la couleur change d'un coup", () => {
    expect(reduit).toMatch(/\.btn[^{]*\{[^}]*transition:\s*none/);
    expect(reduitBloc).toMatch(/transform:\s*none/);
    expect(reduitBloc).toMatch(/\.btn::before,[\s\S]*?transition:\s*none/);
  });

  test("le texte reste contrasté sur le bouton éclairé, dans les deux thèmes (4,5:1 minimum)", () => {
    const citronSurvol = resoudre(variable(blocSombre, "--citron-survol"), blocSombre);
    expect(contraste(couleur("encre"), citronSurvol)).toBeGreaterThanOrEqual(4.5);
    for (const b of [blocSombre, blocClair]) {
      const fond = resoudre(variable(b, "--color-carte-4") || "var(--color-carte-4)", b);
      const texte = resoudre(variable(b, "--color-sur-fond") || "var(--color-sur-fond)", b);
      expect(contraste(texte, fond)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
