import { describe, expect, test } from "vitest";
import {
  BALANCEMENT_PIECE,
  FLOTTEMENT,
  FLOTTEMENT_TELEPHONE,
  GABARITS,
  PLACES_TELEPHONE,
  placerOrdinateur,
  type Boite,
  type Zones,
} from "../src/components/placement3d";

// Zones réelles de l'accueil mesurées dans le navigateur (unités de la scène 3D, y vers le haut)
const ecrans: [string, Zones][] = [
  ["1024 × 768", { demiLargeur: 5.01, demiHauteur: 3.15, mot: { gauche: -4.09, droite: 4.09, haut: 3.14, bas: 0.13 }, accroche: { gauche: -1.53, droite: 1.53, haut: -0.02, bas: -0.63 }, actions: { gauche: -2.47, droite: 2.47, haut: -1.19, bas: -1.85 } }],
  ["1280 × 720", { demiLargeur: 6.76, demiHauteur: 3.15, mot: { gauche: -5.47, droite: 5.47, haut: 3.93, bas: -0.11 }, accroche: { gauche: -2.05, droite: 2.05, haut: -0.27, bas: -1.08 }, actions: { gauche: -2.65, droite: 2.65, haut: -1.68, bas: -2.38 } }],
  ["1440 × 900", { demiLargeur: 5.85, demiHauteur: 3.15, mot: { gauche: -4.38, droite: 4.38, haut: 3.1, bas: -0.13 }, accroche: { gauche: -1.63, droite: 1.63, haut: -0.26, bas: -0.9 }, actions: { gauche: -2.01, droite: 2.01, haut: -1.36, bas: -1.89 } }],
  ["1920 × 1080", { demiLargeur: 6.37, demiHauteur: 3.15, mot: { gauche: -3.49, droite: 3.49, haut: 2.47, bas: -0.11 }, accroche: { gauche: -1.3, droite: 1.3, haut: -0.21, bas: -0.71 }, actions: { gauche: -1.61, droite: 1.61, haut: -1.08, bas: -1.51 } }],
];

type Nom = keyof typeof GABARITS;
type Disque = { x: number; y: number; r: number };
const autres = (Object.keys(GABARITS) as Nom[]).filter((nom) => nom !== "piece");

// Encombrement d'un objet à sa place, flottement compris (null s'il est caché)
function encombrement(nom: Nom, z: Zones): Boite | null {
  const place = placerOrdinateur(z)[nom];
  if (!place) return null;
  const g = GABARITS[nom];
  const fx = nom === "piece" ? 0 : FLOTTEMENT.x;
  const fy = nom === "piece" ? BALANCEMENT_PIECE.ordinateur : FLOTTEMENT.y;
  return { gauche: place.x - g.l * place.s - fx, droite: place.x + g.l * place.s + fx, haut: place.y + g.h * place.s + fy, bas: place.y - g.h * place.s - fy };
}

// Chevauchement horizontal et vertical de deux boîtes (0 si elles ne se touchent pas ou si l'objet est caché)
function chevauchement(a: Boite | null, b: Boite) {
  if (!a) return 0;
  const l = Math.min(a.droite, b.droite) - Math.max(a.gauche, b.gauche);
  const h = Math.min(a.haut, b.haut) - Math.max(a.bas, b.bas);
  return l > 0 && h > 0 ? Math.min(l, h) : 0;
}

// La pièce de troc vue de face est un disque : touche-t-il une boîte (jamais un objet caché) ?
function touche(d: Disque, b: Boite | null) {
  if (!b) return false;
  const x = Math.min(Math.max(d.x, b.gauche), b.droite);
  const y = Math.min(Math.max(d.y, b.bas), b.haut);
  return (x - d.x) ** 2 + (y - d.y) ** 2 < d.r ** 2;
}

// Part du disque posée dans une boîte, et abscisse la plus à gauche de cette part
function partDans(d: Disque, b: Boite) {
  let total = 0;
  let dedans = 0;
  let gauche = Infinity;
  const pas = d.r / 60;
  for (let x = d.x - d.r; x <= d.x + d.r; x += pas) {
    for (let y = d.y - d.r; y <= d.y + d.r; y += pas) {
      if ((x - d.x) ** 2 + (y - d.y) ** 2 > d.r ** 2) continue;
      total++;
      if (x >= b.gauche && x <= b.droite && y >= b.bas && y <= b.haut) {
        dedans++;
        gauche = Math.min(gauche, x);
      }
    }
  }
  return { part: dedans / total, gauche };
}

describe("placement des objets 3D sur ordinateur", () => {
  test.each(ecrans)("%s : la pièce de troc domine, au moins 1,8 fois la taille du plus gros autre objet", (_e, z) => {
    const places = placerOrdinateur(z);
    const rayon = GABARITS.piece.l * places.piece.s;
    for (const nom of autres) {
      const place = places[nom];
      if (place) expect(rayon / (Math.max(GABARITS[nom].l, GABARITS[nom].h) * place.s), nom).toBeGreaterThanOrEqual(1.8);
    }
  });

  test.each(ecrans)("%s : la pièce de troc ne mord que sur le bas du O (un quart d'elle au plus), sans toucher l'accroche ni les boutons", (_e, z) => {
    const p = placerOrdinateur(z).piece;
    // Au plus haut de son balancement
    const { part, gauche } = partDans({ x: p.x, y: p.y + BALANCEMENT_PIECE.ordinateur, r: GABARITS.piece.l * p.s }, z.mot);
    expect(part).toBeLessThanOrEqual(0.25);
    // Le O est la dernière lettre : il commence vers 84 % de la largeur du mot
    if (part > 0) expect(gauche).toBeGreaterThanOrEqual(z.mot.gauche + 0.84 * (z.mot.droite - z.mot.gauche));
    expect(chevauchement(encombrement("piece", z), z.accroche)).toBe(0);
    expect(chevauchement(encombrement("piece", z), z.actions)).toBe(0);
  });

  test.each(ecrans)("%s : aucun objet ne touche la pièce de troc", (_e, z) => {
    const p = placerOrdinateur(z).piece;
    const disque = { x: p.x, y: p.y, r: GABARITS.piece.l * p.s + BALANCEMENT_PIECE.ordinateur };
    for (const nom of autres) {
      expect(touche(disque, encombrement(nom, z)), nom).toBe(false);
    }
  });

  test.each(ecrans)("%s : aucun objet ne touche l'accroche ni les boutons", (_e, z) => {
    for (const nom of Object.keys(GABARITS) as Nom[]) {
      expect(chevauchement(encombrement(nom, z), z.accroche), nom).toBe(0);
      expect(chevauchement(encombrement(nom, z), z.actions), nom).toBe(0);
    }
  });

  test.each(ecrans)("%s : les autres objets ne touchent les lettres du mot que de quelques pixels au plus", (_e, z) => {
    // Le haut de la boîte du mot est réservé à l'accent : les lettres commencent à 30 % de sa hauteur
    const lettres = { ...z.mot, haut: z.mot.haut - 0.3 * (z.mot.haut - z.mot.bas) };
    for (const nom of autres) {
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
      if (!b) continue;
      expect(b.gauche, nom).toBeGreaterThanOrEqual(-z.demiLargeur - 0.001);
      expect(b.droite, nom).toBeLessThanOrEqual(z.demiLargeur + 0.001);
      expect(b.bas, nom).toBeGreaterThanOrEqual(-z.demiHauteur - 0.001);
      expect(b.haut, nom).toBeLessThanOrEqual(z.demiHauteur + 0.001);
    }
  });
});

describe("placement des objets 3D sur téléphone", () => {
  // Place vue par la caméra, posée à 10 unités (scene3d.ts) : la perspective est ramenée au plan z = 0
  const vue = (nom: Nom) => {
    const pose = PLACES_TELEPHONE[nom];
    if (!pose) return null;
    const k = 10 / (10 - pose.p[2]);
    return { x: pose.p[0] * k, y: pose.p[1] * k, s: pose.s * k };
  };
  const visibles = autres.filter((nom) => vue(nom));

  test("la pièce de troc domine, au moins 1,8 fois la taille du plus gros autre objet", () => {
    const rayon = GABARITS.piece.l * vue("piece")!.s;
    for (const nom of visibles) {
      expect(rayon / (Math.max(GABARITS[nom].l, GABARITS[nom].h) * vue(nom)!.s), nom).toBeGreaterThanOrEqual(1.8);
    }
  });

  test("aucun objet ne touche la pièce de troc", () => {
    const p = vue("piece")!;
    const disque = { x: p.x, y: p.y, r: GABARITS.piece.l * p.s + BALANCEMENT_PIECE.telephone };
    for (const nom of visibles) {
      const v = vue(nom)!;
      const g = GABARITS[nom];
      const boite = {
        gauche: v.x - g.l * v.s - FLOTTEMENT_TELEPHONE.x,
        droite: v.x + g.l * v.s + FLOTTEMENT_TELEPHONE.x,
        haut: v.y + g.h * v.s + FLOTTEMENT_TELEPHONE.y,
        bas: v.y - g.h * v.s - FLOTTEMENT_TELEPHONE.y,
      };
      expect(touche(disque, boite), nom).toBe(false);
    }
  });
});
