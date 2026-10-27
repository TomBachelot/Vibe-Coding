import { describe, expect, test } from "vitest";
import { FLOTTEMENT, GABARITS, placerOrdinateur, type Boite, type Zones } from "../src/components/placement3d";

// Zones réelles de l'accueil mesurées dans le navigateur (unités de la scène 3D, y vers le haut)
const ecrans: [string, Zones][] = [
  ["1024 × 768", { demiLargeur: 5.01, demiHauteur: 3.15, mot: { gauche: -4.09, droite: 4.09, haut: 3.14, bas: 0.13 }, accroche: { gauche: -1.53, droite: 1.53, haut: -0.02, bas: -0.63 }, actions: { gauche: -2.47, droite: 2.47, haut: -1.19, bas: -1.85 } }],
  ["1280 × 720", { demiLargeur: 6.76, demiHauteur: 3.15, mot: { gauche: -5.47, droite: 5.47, haut: 3.93, bas: -0.11 }, accroche: { gauche: -2.05, droite: 2.05, haut: -0.27, bas: -1.08 }, actions: { gauche: -2.65, droite: 2.65, haut: -1.68, bas: -2.38 } }],
  ["1440 × 900", { demiLargeur: 5.85, demiHauteur: 3.15, mot: { gauche: -4.38, droite: 4.38, haut: 3.1, bas: -0.13 }, accroche: { gauche: -1.63, droite: 1.63, haut: -0.26, bas: -0.9 }, actions: { gauche: -2.01, droite: 2.01, haut: -1.36, bas: -1.89 } }],
  ["1920 × 1080", { demiLargeur: 6.37, demiHauteur: 3.15, mot: { gauche: -3.49, droite: 3.49, haut: 2.47, bas: -0.11 }, accroche: { gauche: -1.3, droite: 1.3, haut: -0.21, bas: -0.71 }, actions: { gauche: -1.61, droite: 1.61, haut: -1.08, bas: -1.51 } }],
];

type Nom = keyof typeof GABARITS;

// Encombrement d'un objet à sa place, flottement compris
function encombrement(nom: Nom, z: Zones): Boite {
  const place = placerOrdinateur(z)[nom];
  const g = GABARITS[nom];
  const fx = nom === "piece" ? 0 : FLOTTEMENT.x;
  const fy = nom === "piece" ? 0.1 : FLOTTEMENT.y;
  return { gauche: place.x - g.l * place.s - fx, droite: place.x + g.l * place.s + fx, haut: place.y + g.h * place.s + fy, bas: place.y - g.h * place.s - fy };
}

// Chevauchement horizontal et vertical de deux boîtes (0 si elles ne se touchent pas)
function chevauchement(a: Boite, b: Boite) {
  const l = Math.min(a.droite, b.droite) - Math.max(a.gauche, b.gauche);
  const h = Math.min(a.haut, b.haut) - Math.max(a.bas, b.bas);
  return l > 0 && h > 0 ? Math.min(l, h) : 0;
}

describe("placement des objets 3D sur ordinateur", () => {
  test.each(ecrans)("%s : la pièce de troc est sous le mot, à côté de l'accroche et des boutons, sans les toucher", (_e, z) => {
    const piece = encombrement("piece", z);
    expect(chevauchement(piece, z.mot)).toBe(0);
    expect(chevauchement(piece, z.accroche)).toBe(0);
    expect(chevauchement(piece, z.actions)).toBe(0);
  });

  test.each(ecrans)("%s : aucun objet ne touche l'accroche ni les boutons", (_e, z) => {
    for (const nom of Object.keys(GABARITS) as Nom[]) {
      expect(chevauchement(encombrement(nom, z), z.accroche), nom).toBe(0);
      expect(chevauchement(encombrement(nom, z), z.actions), nom).toBe(0);
    }
  });

  test.each(ecrans)("%s : les objets ne touchent les lettres du mot que de quelques pixels au plus", (_e, z) => {
    // Le haut de la boîte du mot est réservé à l'accent : les lettres commencent à 30 % de sa hauteur
    const lettres = { ...z.mot, haut: z.mot.haut - 0.3 * (z.mot.haut - z.mot.bas) };
    for (const nom of Object.keys(GABARITS) as Nom[]) {
      expect(chevauchement(encombrement(nom, z), lettres), nom).toBeLessThanOrEqual(0.1);
    }
  });

  test.each(ecrans)("%s : aucun objet ne couvre l'accent du É", (_e, z) => {
    // L'accent occupe le haut de la boîte du mot, au-dessus du É (5e lettre sur 6)
    const largeur = z.mot.droite - z.mot.gauche;
    const accent = { gauche: z.mot.gauche + 0.66 * largeur, droite: z.mot.gauche + 0.84 * largeur, haut: z.mot.haut, bas: z.mot.haut - 0.4 * (z.mot.haut - z.mot.bas) };
    for (const nom of Object.keys(GABARITS) as Nom[]) {
      expect(chevauchement(encombrement(nom, z), accent), nom).toBe(0);
    }
  });

  test.each(ecrans)("%s : tous les objets restent dans la zone 3D", (_e, z) => {
    for (const nom of Object.keys(GABARITS) as Nom[]) {
      const b = encombrement(nom, z);
      expect(b.gauche, nom).toBeGreaterThanOrEqual(-z.demiLargeur - 0.001);
      expect(b.droite, nom).toBeLessThanOrEqual(z.demiLargeur + 0.001);
      expect(b.bas, nom).toBeGreaterThanOrEqual(-z.demiHauteur - 0.001);
      expect(b.haut, nom).toBeLessThanOrEqual(z.demiHauteur + 0.001);
    }
  });
});
