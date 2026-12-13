import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Harmonisation du 12/11 (ta demande) : une seule famille de survol pour les liens texte, celle de « Mentions
// légales » (jaune la nuit, rouge foncé le jour) ; et les chiffres de l'accueil, seulement à partir de 20.
const racine = join(__dirname, "..");
const charte = readFileSync(join(racine, "src/app/globals.css"), "utf8");
const bloc = charte.slice(charte.indexOf("=== Harmonisation (12/11"));

describe("une seule famille de survol pour les liens", () => {
  test("en-tête et liens dans le texte : jaune la nuit, rouge foncé le jour, à la souris seulement", () => {
    const souris = bloc.match(/@media \(hover: hover\)[^{]*\{([\s\S]*?)\n  \}/)?.[1] ?? "";
    expect(souris).toMatch(/\.lien-appli:hover,\s*\.lien-feuille:hover\s*\{\s*color:\s*var\(--color-citron\)/);
    expect(souris).toMatch(/clair"\] \.lien-appli:hover,\s*:root\[data-theme="clair"\] \.lien-feuille:hover\s*\{\s*color:\s*var\(--color-rouge-fonce\)/);
  });

  test("dans l'en-tête, plus de trait qui se dessine au survol ; la page active garde le sien (jamais la couleur seule)", () => {
    expect(bloc).toMatch(/\.lien-appli:not\(\[aria-current="page"\]\):hover::after\s*\{\s*transform:\s*scaleX\(0\)/);
    expect(charte).toMatch(/\.lien-appli\[aria-current="page"\]::after,\s*\.lien-appli:focus-visible::after\s*\{\s*transform:\s*scaleX\(1\)/);
  });

  test("le rouge foncé du jour est lisible sur la feuille blanche (4,5:1 au moins)", () => {
    const hex = charte.match(/--color-rouge-fonce:\s*(#[0-9A-Fa-f]{6})/)?.[1] ?? "";
    const lum = (h: string) =>
      [1, 3, 5]
        .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
        .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
    expect((1 + 0.05) / (lum(hex) + 0.05)).toBeGreaterThanOrEqual(4.5);
  });

  test("Mon profil : email et téléphone en blanc sur la carte dégradée, dans les deux thèmes", () => {
    expect(bloc).toMatch(/\.carte-identite \.identite-detail\s*\{\s*color:\s*var\(--color-blanc\)/);
    const profil = readFileSync(join(racine, "src/app/profil/page.tsx"), "utf8");
    expect(profil).toMatch(/className="identite-detail break-all">\{profil\.email\}/);
  });
});

// Pleine largeur et verre Apple (12/11, tes choix) : plus de colonne étroite, plus de cercles tracés sur les cartes
describe("pleine largeur et cartes de verre", () => {
  const verre = charte.slice(charte.indexOf("=== Pleine largeur et verre Apple"));

  test("l'appli prend toute la largeur de l'écran ; seuls les textes courants gardent une ligne lisible", () => {
    expect(verre).toMatch(/\.conteneur-appli\s*\{\s*max-width:\s*none/);
    expect(verre).toMatch(/\.page-legale\s*\{[^}]*max-width:\s*none;[^}]*column-width:\s*30em/);
    expect(verre).toMatch(/\.fiche-demande\s*\{[^}]*max-width:\s*none/);
  });

  // 13/12 (check-up, règle « pas de dégradés après le haut de page ») : les cartes et tuiles de Publier et son aperçu
  // sortent du verre et passent à plat (test charte-checkup)
  test("les cartes de couleur restantes passent au verre : reflet, halo, liseré clair, et plus aucun cercle tracé", () => {
    const regle = verre.match(/\.fond-univers,\s*\.heros-fiche,\s*\.tuile-campus,\s*\.carte-identite\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(regle).toMatch(/border:\s*1px solid/);
    expect(regle).toMatch(/background:\s*linear-gradient\(180deg/);
    expect(regle).toMatch(/inset 0 1px 0/);
    expect(verre).not.toMatch(/repeating-(radial|linear)-gradient/);
  });
});
