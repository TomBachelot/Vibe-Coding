import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { PIECE } from "../src/components/piece";

// Icônes du site (conventions Next.js : src/app/favicon.ico, icon.svg, apple-icon.png)
const racine = join(__dirname, "..");
const app = join(racine, "src/app");
const charte = readFileSync(join(app, "globals.css"), "utf8");
const svg = readFileSync(join(app, "icon.svg"), "utf8");
const SIGNATURE_PNG = "89504e470d0a1a0a";
// Empreinte du favicon par défaut de create-next-app, à remplacer par la pièce de troc
const FAVICON_PAR_DEFAUT = "c28fdd2a4f31e2dc64f653962286da5c82a4cdfc518b242d32812c624e9a19a4";

const couleur = (nom: string) => charte.match(new RegExp(`--color-${nom}:\\s*(#[0-9a-fA-F]{6})`))?.[1].toUpperCase();
const attribut = (balise: string | undefined, nom: string) => Number(balise?.match(new RegExp(`\\s${nom}="([^"]+)"`))?.[1]);

// Dessin à plat de la pièce de la page : 64 × 64, pièce de rayon 30 au centre, y vers le bas
const k = 30 / PIECE.rayon;
const versSvg = ([x, y]: [number, number]) => [32 + k * x, 32 - k * y];

describe("icônes du site : la pièce de troc, comme sur la page", () => {
  test("icon.svg reprend les mesures de la pièce 3D : disque, filet et biseau des flèches", () => {
    expect(svg).toMatch(/viewBox="0 0 64 64"/);
    const cercles = svg.match(/<circle[^>]*>/g) ?? [];
    expect(cercles).toHaveLength(2);
    expect(attribut(cercles[0], "r")).toBeCloseTo(30, 1);
    expect(attribut(cercles[1], "r")).toBeCloseTo(k * PIECE.rayonFilet, 1);
    expect(attribut(cercles[1], "stroke-width")).toBeCloseTo(2 * k * PIECE.epaisseurFilet, 1);
    for (const fleche of svg.match(/<path[^>]*>/g) ?? []) {
      expect(attribut(fleche, "stroke-width")).toBeCloseTo(2 * k * PIECE.biseauFleche, 1);
    }
  });

  test("icon.svg reprend exactement les deux flèches de la pièce 3D (la seconde retournée)", () => {
    const h = PIECE.hauteurFleches;
    const attendues = [
      PIECE.fleche.map(([x, y]) => versSvg([x, y + h])),
      PIECE.fleche.map(([x, y]) => versSvg([-x, -y - h])),
    ];
    const chemins = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => (m[1].match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number));
    expect(chemins).toHaveLength(2);
    chemins.forEach((nombres, i) => {
      expect(nombres).toHaveLength(2 * PIECE.fleche.length);
      attendues[i].forEach(([x, y], j) => {
        expect(nombres[2 * j], `flèche ${i + 1}, point ${j + 1}`).toBeCloseTo(x, 1);
        expect(nombres[2 * j + 1], `flèche ${i + 1}, point ${j + 1}`).toBeCloseTo(y, 1);
      });
    });
  });

  test("icon.svg prend les couleurs du logo dans la charte : disque vert laqué, filet, flèche blanche en haut, sauge en bas", () => {
    const valeurs = new Set([...charte.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toUpperCase()));
    const couleurs = [...svg.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0].toUpperCase());
    expect(couleurs.length).toBeGreaterThan(0);
    for (const c of couleurs) expect(valeurs.has(c), c).toBe(true);
    const [, filet] = svg.match(/<circle[^>]*>/g) ?? [];
    expect(filet).toContain(`stroke="${couleur("logo-filet")}"`);
    const [haut, bas] = svg.match(/<path[^>]*>/g) ?? [];
    expect(haut).toContain(`fill="${couleur("logo-fleche-haut")}"`);
    expect(bas).toContain(`fill="${couleur("logo-fleche-bas")}"`);
    expect(svg).toContain(couleur("logo-disque"));
  });

  test("favicon.ico contient la pièce en 16, 32 et 48 px, et n'est plus celui de Next.js", () => {
    const ico = readFileSync(join(app, "favicon.ico"));
    expect(createHash("sha256").update(ico).digest("hex")).not.toBe(FAVICON_PAR_DEFAUT);
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    const tailles: number[] = [];
    for (let i = 0; i < ico.readUInt16LE(4); i++) {
      const entree = 6 + 16 * i;
      const debut = ico.readUInt32LE(entree + 12);
      tailles.push(ico[entree] || 256);
      // Chaque image est un PNG rendu depuis icon.svg
      expect(ico.subarray(debut, debut + 8).toString("hex")).toBe(SIGNATURE_PNG);
    }
    expect(tailles.sort((a, b) => a - b)).toEqual([16, 32, 48]);
  });

  test("apple-icon.png mesure 180 × 180 px (écran d'accueil de l'iPhone)", () => {
    const png = readFileSync(join(app, "apple-icon.png"));
    expect(png.subarray(0, 8).toString("hex")).toBe(SIGNATURE_PNG);
    expect(png.readUInt32BE(16)).toBe(180);
    expect(png.readUInt32BE(20)).toBe(180);
  });
});
