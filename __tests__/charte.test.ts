import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const racine = join(__dirname, "..");
const charte = readFileSync(join(racine, "src/app/globals.css"), "utf8");

// Valeur d'une couleur de la charte, par exemple couleur("citron") → "#DDF450"
function couleur(nom: string): string {
  const trouve = charte.match(new RegExp(`--color-${nom}:\\s*(#[0-9a-fA-F]{6})\\s*;`));
  if (!trouve) throw new Error(`La couleur --color-${nom} manque dans la charte`);
  return trouve[1].toUpperCase();
}

// Luminance relative et rapport de contraste : formules des WCAG 2.2
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string): number {
  const [clair, fonce] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (clair + 0.05) / (fonce + 0.05);
}

// Tous les fichiers .ts et .tsx du dossier src
function fichiersCode(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiersCode(chemin);
    return /\.tsx?$/.test(nom) ? [chemin] : [];
  });
}

describe("charte unique (src/app/globals.css)", () => {
  test("reprend les couleurs validées de design/CHARTE.md", () => {
    const attendues: [string, string][] = [
      ["citron", "#DDF450"],
      ["encre", "#13231A"],
      ["vert", "#3B6145"],
      ["texte-doux", "#4A5A4E"],
      ["cherche", "#6B5320"],
      ["indicatif", "#5B6B5F"],
      ["surface-douce", "#F3F6F1"],
      ["onglets", "#EEF3EC"],
      ["bordure", "#E3E9E1"],
      ["bordure-forte", "#DDE5DA"],
      ["blanc", "#FFFFFF"],
      ["fond-haut", "#24452F"],
      ["fond-bas", "#0F1F16"],
      ["sur-fond", "#FFFFFF"],
      ["sur-fond-doux", "#C9D8C6"],
      // Lumière de la carte adoucie et mot TROKÉO en verre vert d'eau irisé : retours après A2
      // (titre trop ton sur ton, puis trop classique en blanc)
      ["carte-1", "#4F7957"],
      ["carte-2", "#4A7552"],
      ["carte-3", "#436A4B"],
      ["carte-4", "#3F6447"],
      ["carte-5", "#2E4E36"],
      ["verre-1", "#E8F6E3"],
      ["verre-2", "#C4E5BC"],
      ["verre-3", "#B0DBA8"],
    ];
    for (const [nom, valeur] of attendues) {
      expect(couleur(nom), nom).toBe(valeur);
    }
  });

  test("définit les couleurs des objets 3D (thème sombre de design/CHARTE.md)", () => {
    const attendues: [string, string][] = [
      ["3d-nacre", "#F5F8F2"],
      ["3d-sauge", "#8FB592"],
      ["3d-profond", "#24472F"],
      ["3d-verre", "#14281B"],
    ];
    for (const [nom, valeur] of attendues) {
      expect(couleur(nom), nom).toBe(valeur);
    }
  });

  test("définit les couleurs du logo à plat (favicon), relevées sur la pièce 3D vert profond laqué telle qu'affichée", () => {
    const attendues: [string, string][] = [
      ["logo-tranche", "#B2CAB6"],
      ["logo-disque-clair", "#4F8A62"],
      ["logo-disque", "#4A865E"],
      ["logo-disque-ombre", "#3F7652"],
      ["logo-filet", "#C4D8C8"],
      ["logo-fleche-haut", "#F7F7F7"],
      ["logo-fleche-bas", "#E1ECE1"],
    ];
    for (const [nom, valeur] of attendues) {
      expect(couleur(nom), nom).toBe(valeur);
    }
  });

  test("le calcul de contraste suit la formule WCAG", () => {
    expect(contraste("#FFFFFF", "#000000")).toBeCloseTo(21, 1);
    expect(contraste("#13231A", "#DDF450")).toBeCloseTo(13.35, 1);
  });

  test("chaque texte de la charte est contrasté à 4,5:1 minimum", () => {
    const paires: [string, string][] = [
      ["encre", "citron"],
      ["blanc", "vert"],
      ["cherche", "blanc"],
      ["texte-doux", "blanc"],
      ["encre", "blanc"],
      ["indicatif", "blanc"],
      ["sur-fond", "fond-haut"],
      ["sur-fond", "fond-bas"],
      ["sur-fond-doux", "fond-haut"],
      ["sur-fond", "carte-4"],
      ["sur-fond", "carte-5"],
    ];
    for (const [texte, fond] of paires) {
      expect(contraste(couleur(texte), couleur(fond)), `${texte} sur ${fond}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("le pied de page, posé dans la carte, reste lisible (4,5:1 minimum)", () => {
    expect(contraste(couleur("sur-fond-doux"), couleur("carte-4"))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(couleur("sur-fond-doux"), couleur("carte-5"))).toBeGreaterThanOrEqual(4.5);
  });

  test("l'accroche, en grand texte, reste lisible sur le vert moyen de la carte (3:1 minimum)", () => {
    expect(contraste(couleur("sur-fond"), couleur("carte-3"))).toBeGreaterThanOrEqual(3);
  });

  test("le texte blanc reste lisible même au centre de la lumière de la carte (4,5:1 minimum)", () => {
    expect(contraste(couleur("sur-fond"), couleur("carte-1"))).toBeGreaterThanOrEqual(4.5);
  });

  test("le mot TROKÉO, en très grand texte, se détache de chaque vert de la carte (3:1 minimum)", () => {
    for (const mot of ["verre-1", "verre-2", "verre-3"]) {
      for (const fond of ["carte-1", "carte-2", "carte-3", "carte-4", "carte-5"]) {
        expect(contraste(couleur(mot), couleur(fond)), `${mot} sur ${fond}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  test("la lumière de la carte n'utilise que les verts de la carte, du plus clair au centre au plus foncé", () => {
    const halo = charte.match(/--halo:\s*([^;]*);/)?.[1] ?? "";
    expect(halo).not.toMatch(/#|rgba?\(|hsla?\(/);
    const verts = [...halo.matchAll(/--color-(carte-\d)/g)].map((m) => m[1]);
    expect(verts[0]).toBe("carte-1");
    for (let i = 1; i < verts.length; i++) {
      expect(luminance(couleur(verts[i])), verts[i]).toBeLessThanOrEqual(luminance(couleur(verts[i - 1])));
    }
  });

  test("la 3D écrit en entier le nom des couleurs qu'elle lit (sinon Tailwind ne les publie pas sur le site)", () => {
    const scene = readFileSync(join(racine, "src/components/scene3d.ts"), "utf8");
    expect(scene).not.toMatch(/--color-\$\{/);
    for (const nom of ["citron", "3d-nacre", "3d-sauge", "3d-profond", "3d-verre"]) {
      expect(scene, nom).toContain(`"--color-${nom}"`);
    }
  });

  test("définit les deux polices de la charte", () => {
    expect(charte).toMatch(/--font-titre:\s*var\(--font-barlow\)/);
    expect(charte).toMatch(/--font-texte:\s*var\(--font-inter-tight\)/);
  });

  test("définit les boutons et la feuille blanche", () => {
    for (const classe of ["btn", "btn-citron", "btn-contour", "btn-vert", "btn-rond", "feuille"]) {
      expect(charte, classe).toMatch(new RegExp(`\\.${classe}\\s*\\{`));
    }
    const rond = charte.match(/\.btn-rond\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(rond).toMatch(/width:\s*44px/);
    expect(rond).toMatch(/height:\s*44px/);
  });

  test("le mot géant laisse la place à l'accent du É (zone peinte agrandie vers le haut, mot immobile)", () => {
    const mot = charte.match(/\.mot-geant\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(mot).toMatch(/padding-top:\s*0\.2em/);
    expect(mot).toMatch(/margin-top:\s*-0\.2em/);
  });

  test("le mot géant est en verre : reflet en biais, reflets irisés, bord lumineux, en plus du reflet animé", () => {
    const mot = charte.match(/\.mot-geant\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(mot).toMatch(/background-image:\s*var\(--mot-reflet\),\s*var\(--mot-biais\),\s*var\(--mot-irise\),\s*var\(--mot-verre\)/);
    expect(mot).toMatch(/-webkit-text-stroke:\s*2px/);
    expect(charte).toMatch(/--mot-biais:\s*linear-gradient/);
    expect(charte).toMatch(/--mot-irise:\s*linear-gradient/);
  });

  test("le rayon qui traverse le mot n'est pas jaune : blanc et vert d'eau seulement", () => {
    const rayon = charte.match(/--mot-reflet:\s*([^;]*);/)?.[1] ?? "";
    const teintes = [...rayon.matchAll(/rgb\((\d+) (\d+) (\d+)/g)].map((m) => m.slice(1, 4).map(Number));
    expect(teintes.length).toBeGreaterThan(0);
    // Une teinte jaune a beaucoup moins de bleu que de rouge (citron : 232, 255, 140)
    for (const [r, , b] of teintes) expect(b, `rgb(${r} … ${b})`).toBeGreaterThanOrEqual(r);
  });

  test("montre le focus clavier comme le veut la charte", () => {
    expect(charte).toMatch(
      /:focus-visible\s*\{[^}]*outline:\s*3px solid var\(--color-citron\);[^}]*outline-offset:\s*3px;[^}]*box-shadow:\s*0 0 0 7px var\(--color-encre\);/,
    );
  });

  test("coupe les animations si l'appareil demande moins de mouvement", () => {
    expect(charte).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });

  test("le reflet du mot géant et les bulles s'arrêtent si l'appareil demande moins de mouvement", () => {
    const bloc = charte.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(bloc).toMatch(/\.mot-geant/);
    expect(bloc).toMatch(/\.bulle/);
    expect(bloc).toMatch(/animation:\s*none/);
  });

  test("le bouton pause arrête toutes les animations CSS", () => {
    expect(charte).toMatch(/:root\[data-mouvement="pause"\][^{]*\{[^}]*animation-play-state:\s*paused/);
  });

  test("la pause ne fige pas l'apparition de la page (sinon les textes resteraient transparents)", () => {
    const selecteurs = charte.match(/((?::root\[data-mouvement="pause"\][^,{]*,?\s*)+)\{/)?.[1] ?? "";
    expect(selecteurs).toMatch(/\.mot-geant/);
    expect(selecteurs).toMatch(/\.bulle/);
    expect(selecteurs).not.toMatch(/\*/);
    expect(selecteurs).not.toMatch(/apparition/);
  });

  test("aucun écran n'écrit de couleur en dur : tout passe par la charte", () => {
    const fautifs = fichiersCode(join(racine, "src")).filter((fichier) =>
      /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(readFileSync(fichier, "utf8")),
    );
    expect(fautifs).toEqual([]);
  });
});
