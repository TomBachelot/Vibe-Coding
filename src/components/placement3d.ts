// Placement des objets 3D sur ordinateur, calculé à partir des vraies zones du mot géant, de l'accroche
// et des boutons, pour qu'aucun objet ne passe sur un texte, quelle que soit la taille de l'écran.
// Unités de la scène 3D (plan z = 0), y vers le haut. Testé dans __tests__/placement3d.test.ts.

export type Boite = { gauche: number; droite: number; haut: number; bas: number };
export type Place = { x: number; y: number; s: number };
export type Zones = { mot: Boite; accroche: Boite; actions: Boite; demiLargeur: number; demiHauteur: number };

// Demi-largeur (l) et demi-hauteur (h) de chaque objet à l'échelle 1, rotation comprise (en tournant,
// un objet montre sa profondeur et paraît plus large), et son échelle de base (maquette Main)
export const GABARITS = {
  piece: { l: 1.35, h: 1.35, s: 0.6 },
  appareilPhoto: { l: 1.04, h: 0.95, s: 0.56 },
  cle: { l: 0.95, h: 0.5, s: 0.5 },
  lecture: { l: 0.8, h: 0.8, s: 0.41 },
  ordinateur: { l: 1.12, h: 0.85, s: 0.5 },
  voiture: { l: 1.25, h: 0.87, s: 0.48 },
};
type Nom = keyof typeof GABARITS;
export type PlacesOrdinateur = Record<Nom, Place>;

// Flottement des objets autour de leur place (la pièce flotte de 0,1 en hauteur seulement)
export const FLOTTEMENT = { x: 0.12, y: 0.22 };

const HAUTEUR_MOT_REFERENCE = 3.23; // hauteur du mot à 1 440 × 900
const borne = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

export function placerOrdinateur({ mot, accroche, actions, demiLargeur: L, demiHauteur: H }: Zones): PlacesOrdinateur {
  const hauteurMot = mot.haut - mot.bas;
  const largeurMot = mot.droite - mot.gauche;
  // Les objets suivent la taille du mot à l'écran
  const f = borne(hauteurMot / HAUTEUR_MOT_REFERENCE, 0.75, 1.25);
  const marge = 0.25 * f;
  // Le haut de la boîte du mot est réservé à l'accent du É : les lettres commencent à 30 % de sa hauteur
  const hautLettres = mot.haut - 0.3 * hauteurMot;

  // Échelle d'un objet, réduite s'il doit tenir dans une largeur ou une hauteur disponible
  const echelle = (nom: Nom, largeurDispo = Infinity, hauteurDispo = Infinity) => {
    const g = GABARITS[nom];
    return Math.min(g.s * f, (largeurDispo - 2 * FLOTTEMENT.x - 0.05) / (2 * g.l), (hauteurDispo - 2 * FLOTTEMENT.y) / (2 * g.h));
  };

  // Pièce de troc : sous la fin du mot, à droite de l'accroche et des boutons
  const sPiece = echelle("piece");
  const rPiece = GABARITS.piece.l * sPiece;
  const yPiece = mot.bas - rPiece - 0.1 - marge;
  const textesVoisins = [accroche, actions].filter((t) => t.haut > yPiece - rPiece - 0.1 && t.bas < yPiece + rPiece + 0.1);
  const xPiece = Math.max(mot.droite - rPiece, ...textesVoisins.map((t) => t.droite + rPiece + marge));
  const piece = { x: Math.min(xPiece, L - rPiece - 0.1), y: Math.max(yPiece, -H + rPiece + 0.1), s: sPiece };

  // Appareil photo : dans la marge à gauche du mot, à mi-hauteur des lettres (écart de 0,15 avec le mot)
  const ECART = 0.15;
  const sPhoto = echelle("appareilPhoto", mot.gauche + L - ECART);
  const appareilPhoto = { x: mot.gauche - ECART - GABARITS.appareilPhoto.l * sPhoto - FLOTTEMENT.x, y: (hautLettres + mot.bas) / 2, s: sPhoto };

  // Voiture : dans la marge à droite du mot, en haut des lettres
  const sVoiture = echelle("voiture", L - mot.droite - ECART);
  const voiture = { x: mot.droite + ECART + GABARITS.voiture.l * sVoiture + FLOTTEMENT.x, y: hautLettres - GABARITS.voiture.h * sVoiture - FLOTTEMENT.y, s: sVoiture };

  // Clé et bouton lecture : dans la bande au-dessus des lettres (au-dessus du R et du K, loin de l'accent).
  // Si l'écran est trop peu haut pour cette bande, la clé passe à gauche entre le mot et les boutons,
  // et le bouton lecture dans la marge droite, au pied des lettres.
  const bande = Math.min(mot.haut, H) - hautLettres;
  const yBande = hautLettres + bande / 2;
  const assezDePlace = (nom: Nom) => echelle(nom, Infinity, bande) >= 0.6 * GABARITS[nom].s * f;

  let cle: Place;
  if (assezDePlace("cle")) {
    cle = { x: mot.gauche + 0.25 * largeurMot, y: yBande, s: echelle("cle", Infinity, bande) };
  } else {
    const sCle = echelle("cle", Infinity, mot.bas - actions.haut);
    cle = { x: Math.min((-L + accroche.gauche) / 2, accroche.gauche - marge - GABARITS.cle.l * sCle - FLOTTEMENT.x), y: (mot.bas + actions.haut) / 2, s: sCle };
  }

  let lecture: Place;
  if (assezDePlace("lecture")) {
    lecture = { x: mot.gauche + 0.59 * largeurMot, y: yBande, s: echelle("lecture", Infinity, bande) };
  } else {
    const sLecture = echelle("lecture", L - mot.droite - ECART);
    lecture = { x: mot.droite + ECART + GABARITS.lecture.l * sLecture + FLOTTEMENT.x, y: mot.bas + GABARITS.lecture.h * sLecture + FLOTTEMENT.y, s: sLecture };
  }

  // Ordinateur portable : à gauche des boutons, à leur hauteur
  const sOrdi = echelle("ordinateur");
  const ordinateur = {
    x: Math.max(actions.gauche - marge - GABARITS.ordinateur.l * sOrdi - FLOTTEMENT.x, -L + GABARITS.ordinateur.l * sOrdi + FLOTTEMENT.x),
    y: (actions.haut + actions.bas) / 2,
    s: sOrdi,
  };

  return { piece, appareilPhoto, cle, lecture, ordinateur, voiture };
}
