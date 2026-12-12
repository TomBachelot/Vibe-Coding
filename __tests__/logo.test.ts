import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Logo TROKÉO (lien vers l'accueil) : jamais souligné ; reflet de verre au survol de la souris seulement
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

  test("avec une souris, il prend le verre vert d'eau du grand titre, traversé une fois par un rayon de lumière", () => {
    const souris = charte.match(/@media \(hover: hover\)[^{]*\{([\s\S]*?)\n  \}/)?.[1] ?? "";
    const survol = souris.match(/\.logo\.lien:hover\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(survol).toMatch(/background-image:\s*var\(--logo-reflet\),\s*var\(--logo-verre\)/);
    expect(survol).toMatch(/background-clip:\s*text/);
    expect(survol).toMatch(/color:\s*transparent/);
    // Un seul passage du rayon, en 0,8 s
    expect(survol).toMatch(/animation:\s*reflet-logo 0\.8s [\w-]+ 1 both/);
    expect(charte).toMatch(/@keyframes reflet-logo\s*\{/);
  });

  test("le logo ne grossit pas (un texte qui change d'échelle devient flou)", () => {
    const logo = [...charte.matchAll(/\.logo[^{]*\{([^}]*)\}/g)].map((m) => m[1]).join("");
    expect(logo).not.toMatch(/scale|transform/);
  });

  test("le verre du logo reste lisible, même sous le rayon (grand texte, 3:1 minimum)", () => {
    // Thème sombre : verre vert d'eau sur le fond et la carte vert foncé (le rayon ne fait que l'éclaircir)
    expect(variable(blocSombre, "--logo-verre")).toMatch(/var\(--color-verre-1\)/);
    for (const verre of ["verre-1", "verre-2", "verre-3"]) {
      for (const fond of ["carte-1", "carte-3", "carte-5", "fond-haut", "fond-bas"]) {
        expect(contraste(couleur(verre), couleur(fond)), `sombre ${verre} sur ${fond}`).toBeGreaterThanOrEqual(3);
      }
    }
    // Thème clair : verre vert profond, éclairci par le rayon à son opacité la plus forte
    const reflet = variable(blocClair, "--logo-reflet");
    const opacite = Math.max(...[...reflet.matchAll(/rgb\(255 255 255 \/ ([\d.]+)\)/g)].map((m) => Number(m[1])));
    expect(opacite).toBeGreaterThan(0);
    const eclairci = (hex: string) =>
      "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - opacite) + 255 * opacite).toString(16).padStart(2, "0")).join("");
    for (const verre of ["verre-1", "verre-2", "verre-3"]) {
      for (const fond of ["carte-1", "carte-2", "carte-3", "carte-4", "carte-5", "fond-haut", "fond-bas"]) {
        expect(contraste(eclairci(clair(verre)), clair(fond)), `clair ${verre} sur ${fond}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  test("sans rayon si l'appareil demande moins de mouvement (le verre reste)", () => {
    const bloc = charte.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(bloc).toMatch(/\.logo\.lien:hover\s*\{[^}]*animation:\s*none/);
  });
});
