// Objets 3D de Trokéo : la pièce de troc et un objet par catégorie. Formes et matériaux partagés par la scène de
// l'accueil (scene3d.ts) et par les objets des autres pages (scene-objets.ts). Les couleurs sont lues par
// l'appelant dans la charte (src/app/globals.css), par leur nom entier.
import {
  BoxGeometry,
  type BufferGeometry,
  type Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  type Material,
  Mesh,
  MeshPhysicalMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from "three";
import { PIECE } from "./piece";

export type CouleursObjets = { nacre: Color; sauge: Color; corps: Color; accent: Color; citron: Color; profond: Color; verre: Color };
export type Materiaux = ReturnType<typeof creerMateriaux>;

export function creerMateriaux(c: CouleursObjets) {
  const finitionNacre = { roughness: 0.14, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, iridescence: 0.3, iridescenceIOR: 1.35, sheen: 0.3 };
  const finitionSauge = { roughness: 0.16, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.45, iridescenceIOR: 1.4 };
  return {
    // Nacre et sauge de la pièce de troc : les mêmes dans les deux thèmes
    nacre: new MeshPhysicalMaterial({ ...finitionNacre, color: c.nacre, sheenColor: c.nacre }),
    sauge: new MeshPhysicalMaterial({ ...finitionSauge, color: c.sauge }),
    // Corps et accents des autres objets : nacre et sauge en sombre, vert et nacre en clair (changerCouleurs)
    corps: new MeshPhysicalMaterial({ ...finitionNacre, color: c.corps, sheenColor: c.corps }),
    accent: new MeshPhysicalMaterial({ ...finitionSauge, color: c.accent }),
    citron: new MeshPhysicalMaterial({ color: c.citron, roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 }),
    profond: new MeshPhysicalMaterial({ color: c.profond, roughness: 0.2, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 }),
    verre: new MeshPhysicalMaterial({ color: c.verre, roughness: 0.04, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0 }),
    // Laque vert profond de la pièce de troc : vernis brillant et léger irisé
    laque: new MeshPhysicalMaterial({ color: c.profond, roughness: 0.12, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.25, iridescenceIOR: 1.3 }),
  };
}

// Formes de base
const rectangleArrondi = (w: number, h: number, r: number) => {
  const s = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
};
const dalle = (w: number, h: number, r: number, profondeur: number, biseau: number) =>
  new ExtrudeGeometry(rectangleArrondi(w, h, r), { depth: profondeur, bevelEnabled: true, bevelThickness: biseau, bevelSize: biseau, bevelSegments: 4, curveSegments: 18 }).center();
const polygone = (points: [number, number][], profondeur: number, biseau = 0.025) =>
  new ExtrudeGeometry(new Shape(points.map(([x, y]) => new Vector2(x, y))), { depth: profondeur, bevelEnabled: true, bevelThickness: biseau, bevelSize: biseau, bevelSegments: 3 }).center();
const maille = (g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => {
  const o = new Mesh(g, m);
  o.position.set(x, y, z);
  return o;
};

// La pièce de troc, logo de l'appli (mesures partagées avec le favicon, piece.ts) : un disque en vert profond
// laqué, seul objet foncé parmi les objets nacrés, un filet sauge, une flèche blanche et une flèche sauge
export function creerPiece(M: Materiaux): Group {
  const g = new Group();
  const { rayon: R, epaisseur: H, arrondi: r } = PIECE;
  const profil = [new Vector2(0, -H / 2), new Vector2(R - r, -H / 2)];
  for (let i = 1; i <= 8; i++) {
    const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2);
    profil.push(new Vector2(R - r + r * Math.cos(a), -H / 2 + r + r * Math.sin(a)));
  }
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    profil.push(new Vector2(R - r + r * Math.cos(a), H / 2 - r + r * Math.sin(a)));
  }
  profil.push(new Vector2(0, H / 2));
  const disque = new Mesh(new LatheGeometry(profil, 96), M.laque);
  disque.rotation.x = Math.PI / 2;
  g.add(disque);
  const bord = new Mesh(new TorusGeometry(PIECE.rayonFilet, PIECE.epaisseurFilet, 16, 120), M.sauge);
  bord.position.z = H / 2 + 0.01;
  g.add(bord);
  // polygone() recentre la flèche sur sa boîte : on la décale d'autant pour garder ses vrais points
  const xs = PIECE.fleche.map(([x]) => x);
  const dx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const dy = PIECE.hauteurFleches;
  g.add(maille(polygone(PIECE.fleche, 0.08, PIECE.biseauFleche), M.nacre, dx, dy, H / 2 + 0.06));
  const retour = maille(polygone(PIECE.fleche, 0.08, PIECE.biseauFleche), M.sauge, -dx, -dy, H / 2 + 0.06);
  retour.rotation.z = Math.PI;
  g.add(retour);
  return g;
}

// Photo : un appareil photo
export function creerAppareilPhoto(M: Materiaux): Group {
  const g = new Group();
  g.add(maille(dalle(1.6, 1.05, 0.24, 0.5, 0.08), M.corps));
  g.add(maille(dalle(0.5, 0.28, 0.1, 0.36, 0.05), M.corps, -0.36, 0.62, 0));
  const fut = maille(new CylinderGeometry(0.38, 0.38, 0.3, 48), M.profond, 0.05, -0.02, 0.38);
  fut.rotation.x = Math.PI / 2;
  g.add(fut);
  g.add(maille(new TorusGeometry(0.38, 0.07, 24, 64), M.accent, 0.05, -0.02, 0.53));
  const objectif = maille(new SphereGeometry(0.31, 48, 48), M.verre, 0.05, -0.02, 0.5);
  objectif.scale.z = 0.4;
  g.add(objectif);
  g.add(maille(new SphereGeometry(0.08, 24, 24), M.citron, 0.56, 0.33, 0.33));
  return g;
}

// Logement/coloc : une clé
export function creerCle(M: Materiaux): Group {
  const g = new Group();
  g.add(maille(new TorusGeometry(0.34, 0.12, 32, 80), M.citron, -0.55, 0, 0));
  const tige = maille(new CylinderGeometry(0.09, 0.09, 1.1, 32), M.citron, 0.32, 0, 0);
  tige.rotation.z = Math.PI / 2;
  g.add(tige);
  g.add(maille(new BoxGeometry(0.11, 0.26, 0.14), M.citron, 0.62, -0.16, 0));
  g.add(maille(new BoxGeometry(0.11, 0.18, 0.14), M.citron, 0.82, -0.12, 0));
  return g;
}

// Dev : un ordinateur portable
export function creerOrdinateur(M: Materiaux): Group {
  const g = new Group();
  const base = maille(dalle(1.8, 1.2, 0.12, 0.06, 0.03), M.corps, 0, -0.55, 0.1);
  base.rotation.x = -Math.PI / 2;
  g.add(base);
  const ecran = new Group();
  ecran.position.set(0, 0, -0.48);
  ecran.rotation.x = -0.22;
  g.add(ecran);
  ecran.add(maille(dalle(1.7, 1.1, 0.12, 0.06, 0.03), M.corps));
  ecran.add(maille(dalle(1.48, 0.88, 0.08, 0.01, 0.005), M.verre, 0, 0, 0.06));
  const chevron: [number, number][] = [[-0.2, 0], [0.06, 0.26], [0.17, 0.26], [-0.07, 0], [0.17, -0.26], [0.06, -0.26]];
  ecran.add(maille(polygone(chevron, 0.04), M.citron, -0.33, 0, 0.11));
  const chevron2 = maille(polygone(chevron, 0.04), M.citron, 0.33, 0, 0.11);
  chevron2.rotation.y = Math.PI;
  ecran.add(chevron2);
  const barre = maille(new BoxGeometry(0.07, 0.56, 0.05), M.accent, 0, 0, 0.11);
  barre.rotation.z = -0.35;
  ecran.add(barre);
  return g;
}

// Covoiturage : une voiture
export function creerVoiture(M: Materiaux): Group {
  const g = new Group();
  g.add(maille(dalle(2.0, 0.55, 0.24, 0.9, 0.08), M.corps));
  g.add(maille(dalle(1.1, 0.5, 0.22, 0.74, 0.06), M.verre, -0.12, 0.46, 0));
  for (const [x, z] of [[-0.62, 0.48], [0.62, 0.48], [-0.62, -0.48], [0.62, -0.48]]) {
    const roue = maille(new CylinderGeometry(0.25, 0.25, 0.2, 40), M.profond, x, -0.32, z);
    roue.rotation.x = Math.PI / 2;
    g.add(roue);
  }
  g.add(maille(new SphereGeometry(0.09, 24, 24), M.citron, 1.04, 0.02, 0.3));
  g.add(maille(new SphereGeometry(0.09, 24, 24), M.citron, 1.04, 0.02, -0.3));
  return g;
}

// Vidéo : un bouton lecture
export function creerLecture(M: Materiaux): Group {
  const g = new Group();
  g.add(maille(dalle(1.2, 1.2, 0.34, 0.3, 0.07), M.corps));
  g.add(maille(polygone([[-0.2, -0.3], [0.32, 0], [-0.2, 0.3]], 0.1), M.citron, 0.04, 0, 0.26));
  return g;
}

// Community management : une bulle de discussion, ses trois points en citron
export function creerBulle(M: Materiaux): Group {
  const g = new Group();
  g.add(maille(dalle(1.6, 1.1, 0.42, 0.34, 0.08), M.corps));
  g.add(maille(polygone([[-0.32, 0], [0.06, 0], [-0.36, -0.38]], 0.34, 0.06), M.corps, -0.34, -0.62, 0));
  for (const x of [-0.38, 0, 0.38]) g.add(maille(new SphereGeometry(0.12, 32, 32), M.citron, x, 0.02, 0.26));
  return g;
}
