import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Logo TROKÉO (lien vers l'accueil) : jamais souligné ; un effet au survol de la souris seulement
const charte = readFileSync(join(__dirname, "../src/app/globals.css"), "utf8");
const blocClair = charte.match(/\n:root\[data-theme="clair"\]\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
const blocSombre = charte.match(/\n:root\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";

function couleur(nom: string): string {
  const trouve = charte.match(new RegExp(`--color-${nom}:\\s*(#[0-9a-fA-F]{6})\\s*;`));
  if (!trouve) throw new Error(`La couleur --color-${nom} manque dans la charte`);
  return trouve[1].toUpperCase();
}

const variable = (bloc: string, nom: string) => bloc.match(new RegExp(`${nom}:\\s*([^;]+);`))?.[1].trim() ?? "";
const renvoi = (valeur: string) => valeur.match(/^var\(--color-([\w-]+)\)$/)?.[1] ?? "";
const clair = (nom: string) => {
  const v = blocClair.match(new RegExp(`--color-${nom}:\\s*([^;]+);`))?.[1].trim();
  return v ? (renvoi(v) ? couleur(renvoi(v)) : v.toUpperCase()) : couleur(nom);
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

describe("logo TROKÉO", () => {
  test("il n'est jamais souligné, et un toucher sur téléphone ne laisse aucun effet affiché", () => {
    const base = charte.match(/\n  \.logo\.lien:hover\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(base).toMatch(/text-decoration-line:\s*none/);
    expect(base).toMatch(/color:\s*inherit/);
  });

  test("avec une souris, il change de couleur et grossit légèrement, en douceur", () => {
    const souris = charte.match(/@media \(hover: hover\)\s*\{([\s\S]*?)\n  \}/)?.[1] ?? "";
    expect(souris).toMatch(/\.logo\.lien\s*\{[^}]*transition:[^}]*transform/);
    expect(souris).toMatch(/\.logo\.lien:hover\s*\{[^}]*color:\s*var\(--logo-survol\)/);
    const echelle = Number(souris.match(/\.logo\.lien:hover\s*\{[^}]*transform:\s*scale\(([\d.]+)\)/)?.[1]);
    expect(echelle).toBeGreaterThan(1);
    expect(echelle).toBeLessThanOrEqual(1.06);
  });

  test("couleur au survol : citron en sombre, vert lisible en clair (grand texte, 3:1 minimum)", () => {
    expect(variable(blocSombre, "--logo-survol")).toBe("var(--color-citron)");
    const survol = renvoi(variable(blocClair, "--logo-survol"));
    expect(survol).not.toBe("");
    for (const fond of ["carte-1", "carte-2", "carte-3", "carte-4", "carte-5", "fond-haut", "fond-bas"]) {
      expect(contraste(couleur(survol), clair(fond)), fond).toBeGreaterThanOrEqual(3);
    }
  });

  test("il ne grossit pas si l'appareil demande moins de mouvement", () => {
    const bloc = charte.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(bloc).toMatch(/\.logo\.lien:hover\s*\{[^}]*transform:\s*none/);
  });
});
