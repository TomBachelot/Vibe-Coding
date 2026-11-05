import { describe, expect, test } from "vitest";
import {
  BALANCEMENT_PIECE,
  FLOTTEMENT,
  FLOTTEMENT_TELEPHONE,
  GABARITS,
  TAILLES_A2,
  PLACES_TELEPHONE,
  PROFONDEURS_TELEPHONE,
  enPortrait,
  placerOrdinateur,
  placerTelephone,
  type Boite,
  type Zones,
} from "../src/components/placement3d";

// Zones réelles de l'accueil mesurées dans le navigateur (unités de la scène 3D, y vers le haut)
const ecrans: [string, Zones][] = [
  ["1024 × 768", { demiLargeur: 5.01, demiHauteur: 3.15, mot: { gauche: -4.09, droite: 4.09, haut: 3.14, bas: 0.13 }, accroche: { gauche: -1.53, droite: 1.53, haut: -0.02, bas: -0.63 }, actions: { gauche: -2.47, droite: 2.47, haut: -1.19, bas: -1.85 } }],
  ["1280 × 720", { demiLargeur: 6.76, demiHauteur: 3.15, mot: { gauche: -5.47, droite: 5.47, haut: 3.93, bas: -0.11 }, accroche: { gauche: -2.05, droite: 2.05, haut: -0.27, bas: -1.08 }, actions: { gauche: -2.65, droite: 2.65, haut: -1.68, bas: -2.38 } }],
  ["1440 × 900", { demiLargeur: 5.85, demiHauteur: 3.15, mot: { gauche: -4.38, droite: 4.38, haut: 3.1, bas: -0.13 }, accroche: { gauche: -1.63, droite: 1.63, haut: -0.26, bas: -0.9 }, actions: { gauche: -2.01, droite: 2.01, haut: -1.36, bas: -1.89 } }],
  ["1920 × 1080", { demiLargeur: 6.37, demiHauteur: 3.15, mot: { gauche: -3.49, droite: 3.49, haut: 2.47, bas: -0.11 }, accroche: { gauche: -1.3, droite: 1.3, haut: -0.21, bas: -0.71 }, actions: { gauche: -1.61, droite: 1.61, haut: -1.08, bas: -1.51 } }],
  // Tablettes en paysage et petits ordinateurs : le mot prend presque toute la largeur
  ["1180 × 820", { demiLargeur: 5.32, demiHauteur: 3.15, mot: { gauche: -4.32, droite: 4.32, haut: 3.18, bas: -0.01 }, accroche: { gauche: -1.62, droite: 1.62, haut: -0.15, bas: -0.79 }, actions: { gauche: -2.27, droite: 2.27, haut: -1.31, bas: -1.91 } }],
  ["1194 × 834", { demiLargeur: 5.27, demiHauteur: 3.15, mot: { gauche: -4.28, droite: 4.28, haut: 3.14, bas: -0.02 }, accroche: { gauche: -1.6, droite: 1.6, haut: -0.16, bas: -0.79 }, actions: { gauche: -2.22, droite: 2.22, haut: -1.3, bas: -1.88 } }],
  ["1366 × 1024", { demiLargeur: 4.7, demiHauteur: 3.15, mot: { gauche: -3.73, droite: 3.73, haut: 2.64, bas: -0.11 }, accroche: { gauche: -1.38, droite: 1.38, haut: -0.22, bas: -0.76 }, actions: { gauche: -1.71, droite: 1.71, haut: -1.16, bas: -1.61 } }],
  ["1280 × 800", { demiLargeur: 5.99, demiHauteur: 3.15, mot: { gauche: -4.84, droite: 4.84, haut: 3.48, bas: -0.1 }, accroche: { gauche: -1.82, droite: 1.82, haut: -0.24, bas: -0.95 }, actions: { gauche: -2.34, droite: 2.34, haut: -1.49, bas: -2.11 } }],
  ["1366 × 768", { demiLargeur: 6.79, demiHauteur: 3.15, mot: { gauche: -5.37, droite: 5.37, haut: 3.8, bas: -0.16 }, accroche: { gauche: -2, droite: 2, haut: -0.32, bas: -1.1 }, actions: { gauche: -2.47, droite: 2.47, haut: -1.67, bas: -2.32 } }],
  ["1536 × 864", { demiLargeur: 6.61, demiHauteur: 3.15, mot: { gauche: -4.61, droite: 4.61, haut: 3.26, bas: -0.14 }, accroche: { gauche: -1.71, droite: 1.71, haut: -0.27, bas: -0.94 }, actions: { gauche: -2.12, droite: 2.12, haut: -1.43, bas: -1.99 } }],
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

describe("placement des objets 3D sur tablette en paysage et petit ordinateur", () => {
  // Taille d'un objet par rapport à sa taille validée en A2 (qui suit la taille du mot). Les objets ont grandi
  // le 05/11 là où la place le permet ; sur tablette, ils gardent au moins 75 % de leur taille d'A2.
  const taille = (nom: Nom, z: Zones) => {
    const place = placerOrdinateur(z)[nom];
    const f = Math.min(Math.max((z.mot.haut - z.mot.bas) / 3.23, 0.75), 1.25);
    return place ? place.s / (TAILLES_A2[nom] * f) : null;
  };

  // Tablettes en paysage (iPad 9,7", Air, Pro 11" et 12,9")
  const tablettes = ecrans.filter(([e]) => ["1024 × 768", "1180 × 820", "1194 × 834", "1366 × 1024"].includes(e));
  test.each(tablettes)("%s : l'appareil photo, la voiture, la clé et l'ordinateur gardent au moins 75 % de leur taille normale", (_e, z) => {
    for (const nom of ["appareilPhoto", "voiture", "cle", "ordinateur"] as Nom[]) {
      expect(taille(nom, z), nom).toBeGreaterThanOrEqual(0.75);
    }
  });

  test.each(ecrans)("%s : les objets ne se touchent pas entre eux (flottement compris)", (_e, z) => {
    for (let i = 0; i < autres.length; i++) {
      for (let j = i + 1; j < autres.length; j++) {
        const b = encombrement(autres[j], z);
        if (b) expect(chevauchement(encombrement(autres[i], z), b), `${autres[i]} / ${autres[j]}`).toBe(0);
      }
    }
  });

  // Places validées sur ordinateur (A2), mises à jour le 05/11 : objets plus grands là où la place le permet
  // (même disposition, aucun objet plus petit qu'en A2). Sur ces écrans, rien ne bouge plus.
  const valides: [string, Record<string, { x: number; y: number; s: number } | null>][] = [
    ["1440 × 900", { piece: { x: 4.137, y: -0.8037, s: 0.9 }, appareilPhoto: { x: -5.165, y: 1.0005, s: 0.4952 }, cle: { x: -2.628, y: 2.6155, s: 0.529 }, lecture: { x: 0.7884, y: 2.6155, s: 0.3306 }, ordinateur: { x: -3.052, y: -1.625, s: 0.6 }, voiture: { x: 5.165, y: 1.5526, s: 0.412 } }],
    ["1920 × 1080", { piece: { x: 3.2959, y: -0.6731, s: 0.7189 }, appareilPhoto: { x: -4.2917, y: 0.793, s: 0.5112 }, cle: { x: -2.094, y: 2.373, s: 0.5591 }, lecture: { x: 0.6282, y: 2.373, s: 0.3994 }, ordinateur: { x: -2.4665, y: -1.295, s: 0.4793 }, voiture: { x: 4.2942, y: 1.1042, s: 0.4273 } }],
    ["1536 × 864", { piece: { x: 4.3542, y: -0.8442, s: 0.9474 }, appareilPhoto: { x: -5.5806, y: 1.05, s: 0.6737 }, cle: { x: -2.766, y: 2.695, s: 0.47 }, lecture: { x: 0.8298, y: 2.695, s: 0.2938 }, ordinateur: { x: -3.2105, y: -1.71, s: 0.6316 }, voiture: { x: 5.5839, y: 1.5301, s: 0.5632 } }],
  ];
  test.each(valides)("%s : les places validées sur ordinateur ne changent pas", (nom, attendu) => {
    const places = placerOrdinateur(ecrans.find(([e]) => e === nom)![1]);
    for (const [objet, place] of Object.entries(attendu)) {
      const reel = places[objet as Nom];
      for (const k of ["x", "y", "s"] as const) expect(reel![k], `${objet}.${k}`).toBeCloseTo(place![k], 3);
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

// Zones réelles mesurées en portrait : téléphones (hauteur visible réduite par les barres du navigateur) et
// tablettes. Sur téléphone, les boutons sont sous la zone 3D ; sur tablette, ils sont dedans.
const portraits: [string, Zones][] = [
  ["390 × 844", { demiLargeur: 2.1, demiHauteur: 3.15, mot: { gauche: -1.66, droite: 1.66, haut: 0.83, bas: -0.4 }, accroche: { gauche: -1.15, droite: 1.15, haut: -0.57, bas: -1.02 }, actions: { gauche: -1.88, droite: 1.88, haut: -3.15, bas: -4.49 } }],
  ["402 × 874", { demiLargeur: 2.06, demiHauteur: 3.15, mot: { gauche: -1.62, droite: 1.62, haut: 0.81, bas: -0.39 }, accroche: { gauche: -1.09, droite: 1.09, haut: -0.56, bas: -0.99 }, actions: { gauche: -1.85, droite: 1.85, haut: -3.15, bas: -4.42 } }],
  ["402 × 760", { demiLargeur: 2.52, demiHauteur: 3.15, mot: { gauche: -1.99, droite: 1.99, haut: 0.99, bas: -0.48 }, accroche: { gauche: -1.34, droite: 1.34, haut: -0.68, bas: -1.21 }, actions: { gauche: -2.27, droite: 2.27, haut: -3.15, bas: -4.71 } }],
  ["402 × 700", { demiLargeur: 2.87, demiHauteur: 3.15, mot: { gauche: -2.26, droite: 2.26, haut: 1.12, bas: -0.55 }, accroche: { gauche: -1.53, droite: 1.53, haut: -0.77, bas: -1.37 }, actions: { gauche: -2.58, droite: 2.58, haut: -3.15, bas: -4.92 } }],
  ["402 × 630", { demiLargeur: 3.41, demiHauteur: 3.15, mot: { gauche: -2.69, droite: 2.69, haut: 1.34, bas: -0.65 }, accroche: { gauche: -1.81, droite: 1.81, haut: -0.92, bas: -1.63 }, actions: { gauche: -3.07, droite: 3.07, haut: -3.15, bas: -5.25 } }],
  ["375 × 667", { demiLargeur: 2.89, demiHauteur: 3.15, mot: { gauche: -2.28, droite: 2.28, haut: 1.14, bas: -0.54 }, accroche: { gauche: -1.65, droite: 1.65, haut: -0.79, bas: -1.44 }, actions: { gauche: -2.58, droite: 2.58, haut: -3.15, bas: -5.06 } }],
  ["375 × 553", { demiLargeur: 4.01, demiHauteur: 3.15, mot: { gauche: -3.16, droite: 3.16, haut: 1.58, bas: -0.75 }, accroche: { gauche: -2.29, droite: 2.29, haut: -1.09, bas: -1.99 }, actions: { gauche: -3.58, droite: 3.58, haut: -3.15, bas: -5.8 } }],
  ["360 × 640", { demiLargeur: 2.97, demiHauteur: 3.15, mot: { gauche: -2.35, droite: 2.35, haut: 1.18, bas: -0.55 }, accroche: { gauche: -1.77, droite: 1.77, haut: -0.81, bas: -1.51 }, actions: { gauche: -2.64, droite: 2.64, haut: -3.15, bas: -5.2 } }],
  ["820 × 1180", { demiLargeur: 2.32, demiHauteur: 3.15, mot: { gauche: -1.91, droite: 1.91, haut: 1.46, bas: 0.04 }, accroche: { gauche: -0.73, droite: 0.73, haut: -0.04, bas: -0.33 }, actions: { gauche: -1.44, droite: 1.44, haut: -0.66, bas: -1.04 } }],
  ["768 × 1024", { demiLargeur: 2.58, demiHauteur: 3.15, mot: { gauche: -2.13, droite: 2.13, haut: 1.66, bas: 0.1 }, accroche: { gauche: -0.87, droite: 0.87, haut: -0.01, bas: -0.35 }, actions: { gauche: -1.71, droite: 1.71, haut: -0.74, bas: -1.2 } }],
  ["1024 × 1366", { demiLargeur: 2.47, demiHauteur: 3.15, mot: { gauche: -2.01, droite: 2.01, haut: 1.43, bas: -0.05 }, accroche: { gauche: -0.75, droite: 0.75, haut: -0.13, bas: -0.43 }, actions: { gauche: -1.22, droite: 1.22, haut: -0.7, bas: -1.03 } }],
];

describe("placement des objets 3D en portrait (téléphone, tablette)", () => {
  type Autre = Exclude<Nom, "lecture" | "piece">;
  const objets: Autre[] = ["appareilPhoto", "cle", "ordinateur", "voiture"];
  // La scène pose chaque objet à sa profondeur : vu de la caméra, son flottement est un peu agrandi ou réduit
  const vu = (nom: Autre | "piece") => 10 / (10 - PROFONDEURS_TELEPHONE[nom]);
  const disquePiece = (z: Zones): Disque => {
    const p = placerTelephone(z).piece;
    return { x: p.x, y: p.y, r: GABARITS.piece.l * p.s + BALANCEMENT_PIECE.telephone * vu("piece") };
  };
  const boiteObjet = (nom: Autre, z: Zones): Boite => {
    const p = placerTelephone(z)[nom];
    const g = GABARITS[nom];
    const fx = FLOTTEMENT_TELEPHONE.x * vu(nom);
    const fy = FLOTTEMENT_TELEPHONE.y * vu(nom);
    return { gauche: p.x - g.l * p.s - fx, droite: p.x + g.l * p.s + fx, haut: p.y + g.h * p.s + fy, bas: p.y - g.h * p.s - fy };
  };
  const lettres = (z: Zones): Boite => ({ ...z.mot, haut: z.mot.haut - 0.3 * (z.mot.haut - z.mot.bas) });
  // Même zone d'accent que sur ordinateur : le haut de la boîte du mot, au-dessus du É (5e lettre sur 6)
  const accent = (z: Zones): Boite => {
    const largeur = z.mot.droite - z.mot.gauche;
    return { gauche: z.mot.gauche + 0.66 * largeur, droite: z.mot.gauche + 0.84 * largeur, haut: z.mot.haut, bas: z.mot.haut - 0.4 * (z.mot.haut - z.mot.bas) };
  };
  // Les boutons ne comptent que s'ils sont dans la zone 3D (tablette)
  const textes = (z: Zones) => [lettres(z), accent(z), z.accroche, ...(z.actions.bas > -z.demiHauteur ? [z.actions] : [])];
  // Place validée sur l'écran de référence (390 × 844), vue de la caméra
  const reference = (nom: Autre | "piece") => {
    const pose = PLACES_TELEPHONE[nom]!;
    const k = 10 / (10 - pose.p[2]);
    return { x: pose.p[0] * k, y: pose.p[1] * k, s: pose.s * k };
  };

  test("la disposition en portrait sert sur téléphone, même si la zone 3D est plus large que haute, et sur une tablette en portrait", () => {
    expect(enPortrait(false, 1.08)).toBe(true);
    expect(enPortrait(false, 0.66)).toBe(true);
    expect(enPortrait(true, 0.74)).toBe(true);
    expect(enPortrait(true, 1.86)).toBe(false);
  });

  test("sur l'écran de référence (390 × 844), les places validées sont gardées", () => {
    const places = placerTelephone(portraits[0][1]);
    for (const nom of ["piece", ...objets] as (Autre | "piece")[]) {
      const attendu = reference(nom);
      expect(places[nom].x, `${nom} x`).toBeCloseTo(attendu.x, 1);
      expect(places[nom].y, `${nom} y`).toBeCloseTo(attendu.y, 1);
      expect(places[nom].s / attendu.s, `${nom} taille`).toBeGreaterThan(0.98);
      expect(places[nom].s / attendu.s, `${nom} taille`).toBeLessThan(1.02);
    }
  });

  // Hypothèse corrigée après le premier essai : à 402 × 760, la pièce passe déjà à 93 % pour s'écarter de l'accent
  // (même zone d'accent que sur ordinateur). Seul l'écran sans barres de navigateur (402 × 874) est « assez haut ».
  test.each(portraits.slice(1, 2))("%s : sur un écran assez haut, aucun objet ne rétrécit (taille suivant celle du mot)", (_e, z) => {
    const f = (z.mot.droite - z.mot.gauche) / (portraits[0][1].mot.droite - portraits[0][1].mot.gauche);
    const places = placerTelephone(z);
    for (const nom of ["piece", ...objets] as (Autre | "piece")[]) {
      expect(places[nom].s / (reference(nom).s * f), nom).toBeGreaterThan(0.97);
    }
  });

  test.each(portraits)("%s : la pièce de troc ne touche ni les lettres, ni l'accent du É, ni l'accroche, ni les boutons", (_e, z) => {
    for (const texte of textes(z)) expect(touche(disquePiece(z), texte)).toBe(false);
  });

  test.each(portraits)("%s : aucun autre objet ne touche le mot, l'accroche ni les boutons", (_e, z) => {
    for (const nom of objets) {
      expect(chevauchement(boiteObjet(nom, z), z.mot), nom).toBe(0);
      for (const texte of textes(z)) expect(chevauchement(boiteObjet(nom, z), texte), nom).toBe(0);
    }
  });

  test.each(portraits)("%s : aucun objet ne touche la pièce de troc", (_e, z) => {
    for (const nom of objets) expect(touche(disquePiece(z), boiteObjet(nom, z)), nom).toBe(false);
  });

  test.each(portraits)("%s : la pièce de troc domine, au moins 1,8 fois la taille du plus gros autre objet", (_e, z) => {
    const places = placerTelephone(z);
    const rayon = GABARITS.piece.l * places.piece.s;
    for (const nom of objets) {
      expect(rayon / (Math.max(GABARITS[nom].l, GABARITS[nom].h) * places[nom].s), nom).toBeGreaterThanOrEqual(1.8 - 1e-9);
    }
  });

  test.each(portraits)("%s : tous les objets restent dans la zone 3D", (_e, z) => {
    const d = disquePiece(z);
    expect(d.x - d.r).toBeGreaterThanOrEqual(-z.demiLargeur);
    expect(d.x + d.r).toBeLessThanOrEqual(z.demiLargeur);
    expect(d.y + d.r).toBeLessThanOrEqual(z.demiHauteur);
    for (const nom of objets) {
      const b = boiteObjet(nom, z);
      expect(b.gauche, nom).toBeGreaterThanOrEqual(-z.demiLargeur);
      expect(b.droite, nom).toBeLessThanOrEqual(z.demiLargeur);
      expect(b.bas, nom).toBeGreaterThanOrEqual(-z.demiHauteur);
      expect(b.haut, nom).toBeLessThanOrEqual(z.demiHauteur);
    }
  });

  test.each(portraits)("%s : même sur un écran très peu haut, la pièce garde au moins la moitié de sa taille", (_e, z) => {
    const f = (z.mot.droite - z.mot.gauche) / (portraits[0][1].mot.droite - portraits[0][1].mot.gauche);
    expect(placerTelephone(z).piece.s / (reference("piece").s * f)).toBeGreaterThanOrEqual(0.5);
  });
});
