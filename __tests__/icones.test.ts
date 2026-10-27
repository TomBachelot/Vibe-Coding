import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Icônes du site (conventions Next.js : src/app/favicon.ico, icon.svg, apple-icon.png)
const racine = join(__dirname, "..");
const app = join(racine, "src/app");
const SIGNATURE_PNG = "89504e470d0a1a0a";
// Empreinte du favicon par défaut de create-next-app, à remplacer par la pièce de troc
const FAVICON_PAR_DEFAUT = "c28fdd2a4f31e2dc64f653962286da5c82a4cdfc518b242d32812c624e9a19a4";

describe("icônes du site : la pièce de troc", () => {
  test("icon.svg dessine la pièce (un disque, deux flèches) avec les seules couleurs de la charte", () => {
    const svg = readFileSync(join(app, "icon.svg"), "utf8");
    expect(svg).toMatch(/viewBox="0 0 64 64"/);
    expect(svg.match(/<circle/g)).toHaveLength(1);
    expect(svg.match(/<path/g)).toHaveLength(2);
    const charte = new Set([...readFileSync(join(app, "globals.css"), "utf8").matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toUpperCase()));
    const couleurs = [...svg.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0].toUpperCase());
    expect(couleurs.length).toBeGreaterThan(0);
    for (const c of couleurs) expect(charte.has(c), c).toBe(true);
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
