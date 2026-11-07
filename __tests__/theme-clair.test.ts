import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const racine = join(__dirname, "..");
const charte = readFileSync(join(racine, "src/app/globals.css"), "utf8");

// Bloc du thème clair : il ne redéfinit que les couleurs et effets « par rôle »
const blocClair = charte.match(/\n:root\[data-theme="clair"\]\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
// Bloc des effets du thème sombre (le thème par défaut, validé)
const blocSombre = charte.match(/\n:root\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";

// Valeur d'une couleur commune ou du thème sombre (première définition, dans @theme)
function couleur(nom: string): string {
  const trouve = charte.match(new RegExp(`--color-${nom}:\\s*(#[0-9a-fA-F]{6})\\s*;`));
  if (!trouve) throw new Error(`La couleur --color-${nom} manque dans la charte`);
  return trouve[1].toUpperCase();
}

// Une valeur écrite dans un bloc : couleur (#…) ou renvoi à une couleur de la charte (var(--color-…))
function resoudre(valeur: string): string {
  const renvoi = valeur.match(/^var\(--color-([\w-]+)\)$/);
  if (renvoi) return couleur(renvoi[1]);
  if (!/^#[0-9a-fA-F]{6}$/.test(valeur)) throw new Error(`Valeur inattendue : ${valeur}`);
  return valeur.toUpperCase();
}

function variable(bloc: string, nom: string): string {
  const trouve = bloc.match(new RegExp(`${nom}:\\s*([^;]+);`));
  if (!trouve) throw new Error(`${nom} manque`);
  return trouve[1].trim();
}

// Couleur du thème clair : redéfinie dans le bloc clair, sinon commune aux deux thèmes
function clair(nom: string): string {
  const trouve = blocClair.match(new RegExp(`--color-${nom}:\\s*([^;]+);`));
  return trouve ? resoudre(trouve[1].trim()) : couleur(nom);
}

type Rvb = [number, number, number];
const versRvb = (hex: string): Rvb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rvb;

function luminance(c: string | Rvb): number {
  const rvb = typeof c === "string" ? versRvb(c) : c;
  const [r, g, b] = rvb.map((v) => {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string | Rvb, b: string | Rvb): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

// Pire éclat d'un dégradé de reflets : son opacité la plus forte, avec sa teinte la plus claire
function eclatMaximal(degrade: string): { teinte: Rvb; opacite: number } {
  const points = [...degrade.matchAll(/rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/g)].map((m) => ({
    teinte: [Number(m[1]), Number(m[2]), Number(m[3])] as Rvb,
    opacite: Number(m[4]),
  }));
  if (points.length === 0) throw new Error(`Dégradé illisible : ${degrade}`);
  const opacite = Math.max(...points.map((p) => p.opacite));
  const teinte = points.map((p) => p.teinte).reduce((max, t) => (luminance(t) > luminance(max) ? t : max));
  return { teinte, opacite };
}

const poser = (fond: Rvb, { teinte, opacite }: { teinte: Rvb; opacite: number }): Rvb =>
  fond.map((v, i) => v * (1 - opacite) + teinte[i] * opacite) as Rvb;

const CARTES = ["carte-1", "carte-2", "carte-3", "carte-4", "carte-5"];

describe("thème clair (src/app/globals.css)", () => {
  test("existe dans la charte unique, posé par <html data-theme=\"clair\">", () => {
    expect(blocClair).not.toBe("");
    expect(blocClair).toMatch(/color-scheme:\s*light/);
    expect(blocSombre).toMatch(/color-scheme:\s*dark/);
  });

  test("reprend les couleurs du thème clair (ESP depuis le 05/11)", () => {
    const attendues: [string, string][] = [
      ["fond-haut", "#FFFFFF"],
      ["fond-bas", "#ECE9EA"],
      ["sur-fond", "#0F0F0F"],
      ["sur-fond-doux", "#4D4D4D"],
      ["carte-1", "#FFFFFF"],
      ["carte-2", "#F6F2FB"],
      ["carte-3", "#ECE3F7"],
      ["carte-4", "#E1D4F2"],
      ["carte-5", "#D3C2EC"],
    ];
    for (const [nom, valeur] of attendues) expect(clair(nom), nom).toBe(valeur);
  });

  test("chaque texte posé sur la carte ou le fond clair est contrasté à 4,5:1 minimum", () => {
    for (const fond of [...CARTES, "fond-haut", "fond-bas"]) {
      expect(contraste(clair("sur-fond"), clair(fond)), `sur-fond sur ${fond}`).toBeGreaterThanOrEqual(4.5);
      expect(contraste(clair("sur-fond-doux"), clair(fond)), `sur-fond-doux sur ${fond}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("le survol d'un lien reste lisible en clair (jamais de citron sur fond clair)", () => {
    expect(resoudre(variable(blocSombre, "--lien-survol"))).toBe(couleur("citron"));
    const survol = resoudre(variable(blocClair, "--lien-survol"));
    for (const fond of CARTES) expect(contraste(survol, clair(fond)), fond).toBeGreaterThanOrEqual(4.5);
  });

  test("les boutons contour et ronds se détachent de la carte claire (bord à 3:1 minimum, au repos et au survol)", () => {
    for (const nom of ["--contour-bord", "--contour-survol"]) {
      const bord = resoudre(variable(blocClair, nom));
      for (const fond of CARTES) expect(contraste(bord, clair(fond)), `${nom} sur ${fond}`).toBeGreaterThanOrEqual(3);
    }
  });

  test("le mot TROKÉO en verre violet se détache de chaque teinte de la carte claire (3:1 minimum pour le verre)", () => {
    for (const mot of ["verre-1", "verre-2", "verre-3"]) {
      for (const fond of CARTES) expect(contraste(clair(mot), clair(fond)), `${mot} sur ${fond}`).toBeGreaterThanOrEqual(3);
    }
  });

  // Tes choix du 07/11 : « le même verre que la nuit, en violet », puis « reflets plus doux ». Reflets, irisé et rayon
  // ont les mêmes teintes et la même place que la nuit, à moitié de leur force. Sous le rayon, le mot peut descendre
  // sous 3:1 : TROKÉO est le logo (nom lu par les lecteurs d'écran), exempté d'exigence de contraste (WCAG 1.4.3, « logotypes »).
  test("en clair, le mot TROKÉO a le verre de la nuit (mêmes reflets, irisé, rayon), en violet et deux fois plus doux", () => {
    const sansOpacite = (v: string) => v.replace(/\/ [\d.]+\)/g, ")");
    const opacites = (v: string) => [...v.matchAll(/\/ ([\d.]+)\)/g)].map((m) => Number(m[1]));
    for (const nom of ["--mot-biais", "--mot-irise", "--mot-reflet"]) {
      const [jour, nuit] = [variable(blocClair, nom), variable(blocSombre, nom)];
      expect(sansOpacite(jour), nom).toBe(sansOpacite(nuit));
      opacites(jour).forEach((o, i) => expect(o, nom).toBeCloseTo(opacites(nuit)[i] / 2, 3));
    }
    expect(blocClair).toMatch(/logotype|logo/i);
  });

  // La nuit, la tranche blanche se fond dans le verre blanc : aucun contour visible. En clair, pas de contour non plus (ton retour du 07/11)
  test("en clair, le mot TROKÉO n'a aucun contour visible", () => {
    expect(variable(blocClair, "--mot-bord")).toBe("transparent");
  });

  test("en clair aussi, le rayon qui traverse le mot n'est pas jaune", () => {
    const teintes = [...variable(blocClair, "--mot-reflet").matchAll(/rgb\((\d+) (\d+) (\d+)/g)].map((m) => m.slice(1, 4).map(Number));
    expect(teintes.length).toBeGreaterThan(0);
    for (const [r, , b] of teintes) expect(b).toBeGreaterThanOrEqual(r);
  });

  test("objets 3D : corps nacrés et accents sauge en sombre, corps verts et accents nacrés en clair", () => {
    expect(couleur("3d-corps")).toBe(couleur("3d-nacre"));
    expect(couleur("3d-accent")).toBe(couleur("3d-sauge"));
    expect(clair("3d-corps")).toBe(couleur("vert"));
    expect(clair("3d-accent")).toBe(couleur("3d-nacre"));
  });

  test("la pièce de troc garde ses couleurs dans les deux thèmes", () => {
    for (const nom of ["3d-nacre", "3d-sauge", "3d-profond"]) expect(blocClair, nom).not.toMatch(new RegExp(`--color-${nom}:`));
  });

  test("la 3D lit les couleurs du corps et des accents par leur nom entier (sinon Tailwind ne les publie pas)", () => {
    const scene = readFileSync(join(racine, "src/components/scene3d.ts"), "utf8");
    for (const nom of ["3d-corps", "3d-accent"]) expect(scene, nom).toContain(`"--color-${nom}"`);
  });

  test("le bouton soleil/lune ne garde que le nom et l'icône du thème affiché", () => {
    expect(charte).toMatch(/:root\[data-theme="clair"\] \.si-sombre,\s*:root:not\(\[data-theme="clair"\]\) \.si-clair\s*\{\s*display:\s*none;\s*\}/);
  });

  test("le menu du téléphone reste un panneau foncé à texte blanc dans les deux thèmes", () => {
    const lien = charte.match(/\.menu-panneau a\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(lien).toMatch(/color:\s*var\(--color-blanc\)/);
  });
});
