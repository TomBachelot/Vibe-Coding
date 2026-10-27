// Placement des objets 3D, calculé à partir des vraies zones du mot géant, de l'accroche et des boutons, pour
// qu'aucun objet ne passe sur un texte, quelle que soit la taille de l'écran. Sur ordinateur : objets autour du
// mot. En portrait (téléphone, tablette) : la maquette AccueilMobile ajustée, adaptée à la hauteur visible.
// Unités de la scène 3D (plan z = 0), y vers le haut. Testé dans __tests__/placement3d.test.ts.

export type Boite = { gauche: number; droite: number; haut: number; bas: number };
export type Place = { x: number; y: number; s: number };
export type Pose = { p: [number, number, number]; s: number };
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
// Le bouton lecture peut être caché (null) sur un écran trop peu haut
export type PlacesOrdinateur = Record<Exclude<Nom, "lecture">, Place> & { lecture: Place | null };

// La pièce de troc est 1,5 fois plus grande que dans la maquette sur ordinateur (1,2 fois sur téléphone)
export const GRANDEUR_PIECE = 1.5;

// Flottement des objets autour de leur place, et balancement de la pièce (en hauteur seulement)
export const FLOTTEMENT = { x: 0.12, y: 0.22 };
export const FLOTTEMENT_TELEPHONE = { x: 0.08, y: 0.16 };
export const BALANCEMENT_PIECE = { ordinateur: 0.1, telephone: 0.06 };

// Places sur téléphone : pièce agrandie au-dessus du mot, appareil photo et ordinateur plus petits, dans les
// coins du haut pour ne pas la toucher sans sortir de l'écran, clé et voiture sous l'accroche, bouton lecture caché
export const PLACES_TELEPHONE: Partial<Record<Nom, Pose>> = {
  piece: { p: [0, 1.72, 0.5], s: 0.67 },
  appareilPhoto: { p: [-1.52, 2.5, 0], s: 0.4 },
  cle: { p: [-1.4, -2.0, 0], s: 0.46 },
  ordinateur: { p: [1.55, 2.45, -0.3], s: 0.36 },
  voiture: { p: [1.3, -2.05, 0.2], s: 0.4 },
};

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

  // Pièce de troc, logo de l'appli : plus grande que la maquette pour dominer les autres objets.
  // Elle mord sur le bas du O (son haut monte d'un demi-rayon sur le mot), à droite de l'accroche et des boutons.
  const sPiece = GRANDEUR_PIECE * GABARITS.piece.s * f;
  const rPiece = GABARITS.piece.l * sPiece;
  const yPiece = Math.max(mot.bas - 0.5 * rPiece, -H + rPiece + BALANCEMENT_PIECE.ordinateur + 0.05);
  const textesVoisins = [accroche, actions].filter((t) => t.haut > yPiece - rPiece - 0.1 && t.bas < yPiece + rPiece + 0.1);
  const xPiece = Math.min(Math.max(mot.droite - 0.2 * rPiece, ...textesVoisins.map((t) => t.droite + rPiece + marge)), L - rPiece - 0.1);
  // Si le bord de l'écran la repousse vers la gauche, elle descend : au pied du mot, elle ne touche que le O
  // (dernière lettre, vers 85 % de la largeur du mot), balancement compris
  const corde = Math.max(0, xPiece - (mot.gauche + 0.85 * largeurMot));
  const enfoncement = Math.sqrt(Math.max(0, rPiece ** 2 - corde ** 2)) + BALANCEMENT_PIECE.ordinateur;
  const piece = { x: xPiece, y: Math.min(yPiece, mot.bas - enfoncement), s: sPiece };

  // Appareil photo : dans la marge à gauche du mot, à mi-hauteur des lettres (écart de 0,15 avec le mot)
  const ECART = 0.15;
  const sPhoto = echelle("appareilPhoto", mot.gauche + L - ECART);
  const appareilPhoto = { x: mot.gauche - ECART - GABARITS.appareilPhoto.l * sPhoto - FLOTTEMENT.x, y: (hautLettres + mot.bas) / 2, s: sPhoto };

  // Voiture : dans la marge à droite du mot, en haut des lettres
  const sVoiture = echelle("voiture", L - mot.droite - ECART);
  const voiture = { x: mot.droite + ECART + GABARITS.voiture.l * sVoiture + FLOTTEMENT.x, y: hautLettres - GABARITS.voiture.h * sVoiture - FLOTTEMENT.y, s: sVoiture };

  // Clé et bouton lecture : dans la bande au-dessus des lettres (au-dessus du R et du K, loin de l'accent).
  // Si l'écran est trop peu haut pour cette bande, la clé passe à gauche entre le mot et les boutons,
  // et le bouton lecture est caché : la pièce occupe le pied du mot à droite.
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

  const lecture = assezDePlace("lecture") ? { x: mot.gauche + 0.59 * largeurMot, y: yBande, s: echelle("lecture", Infinity, bande) } : null;

  // Ordinateur portable : à gauche des boutons, à leur hauteur
  const sOrdi = echelle("ordinateur");
  const ordinateur = {
    x: Math.max(actions.gauche - marge - GABARITS.ordinateur.l * sOrdi - FLOTTEMENT.x, -L + GABARITS.ordinateur.l * sOrdi + FLOTTEMENT.x),
    y: (actions.haut + actions.bas) / 2,
    s: sOrdi,
  };

  return { piece, appareilPhoto, cle, lecture, ordinateur, voiture };
}

// Disposition en portrait (pièce au-dessus du mot) : sur téléphone, même quand les barres du navigateur rendent la
// zone 3D plus large que haute, et partout où la zone 3D est plus haute que large (tablette en portrait)
export function enPortrait(ecranOrdinateur: boolean, aspect: number) {
  return !ecranOrdinateur || aspect < 1;
}

// Profondeur de chaque objet en portrait (la pièce, devant, paraît plus grande)
export const PROFONDEURS_TELEPHONE = { piece: 0.5, appareilPhoto: 0, cle: 0, ordinateur: -0.3, voiture: 0.2 };
export type PlacesPortrait = Record<keyof typeof PROFONDEURS_TELEPHONE, Place>;

const LARGEUR_MOT_REFERENCE = 3.32; // largeur du mot sur l'écran où PLACES_TELEPHONE est validé (390 × 844)
const BORD_PORTRAIT = 0.1;
const ECART_PORTRAIT = 0.15;

// Portrait : les places validées (PLACES_TELEPHONE) suivent la taille du mot, puis chaque objet reste dans sa bande,
// au-dessus du mot ou sous l'accroche et les boutons. Sur un écran peu haut (barres du navigateur), un objet
// rétrécit au lieu de toucher un texte ou de sortir de l'écran. Places au plan z = 0, comme placerOrdinateur.
export function placerTelephone({ mot, accroche, actions, demiHauteur: H }: Zones): PlacesPortrait {
  const largeurMot = mot.droite - mot.gauche;
  const hauteurMot = mot.haut - mot.bas;
  const f = largeurMot / LARGEUR_MOT_REFERENCE;
  // Le haut de la boîte du mot est réservé à l'accent : les lettres commencent à 30 % de sa hauteur
  const hautLettres = mot.haut - 0.3 * hauteurMot;
  const plafond = H - BORD_PORTRAIT;
  // Sur tablette, les boutons sont dans la zone 3D ; sur téléphone, ils sont dessous
  const pied = actions.bas > -H ? Math.min(accroche.bas, actions.bas) : accroche.bas;
  // Vu de la caméra (posée à 10 unités), un objet plus proche paraît plus grand et bouge plus
  const vu = (nom: keyof typeof PROFONDEURS_TELEPHONE) => 10 / (10 - PROFONDEURS_TELEPHONE[nom]);
  const reference = (nom: keyof typeof PROFONDEURS_TELEPHONE) => {
    const pose = PLACES_TELEPHONE[nom]!;
    const k = (10 / (10 - pose.p[2])) * f;
    return { x: pose.p[0] * k, y: pose.p[1] * k, s: pose.s * k };
  };

  // Pièce de troc : à sa place validée si elle tient sous le haut de l'écran. Sinon elle monte au plus haut et
  // peut descendre dans l'espace réservé à l'accent, au-dessus des lettres, sans toucher les lettres ni l'accent
  // du É (au-dessus de la 5e lettre sur 6) ; elle rétrécit seulement si cela ne suffit pas.
  const ref = reference("piece");
  const balancement = BALANCEMENT_PIECE.telephone * vu("piece");
  const accent = { gauche: mot.gauche + 0.66 * largeurMot, droite: mot.gauche + 0.84 * largeurMot, haut: mot.haut, bas: mot.haut - 0.4 * hauteurMot };
  const centre = (r: number) => Math.min(ref.y, plafond - balancement - r);
  const libre = (r: number) => {
    const y = centre(r);
    const R = r + balancement;
    if (y - R < hautLettres + 0.05 * f) return false;
    const px = borne(0, accent.gauche, accent.droite);
    const py = borne(y, accent.bas, accent.haut);
    return px ** 2 + (py - y) ** 2 >= R ** 2;
  };
  let r = GABARITS.piece.l * ref.s;
  if (!libre(r)) {
    // Plus grand rayon libre, par dichotomie
    let bas = 0;
    let haut = r;
    for (let i = 0; i < 30; i++) {
      const milieu = (bas + haut) / 2;
      if (libre(milieu)) bas = milieu;
      else haut = milieu;
    }
    r = bas;
  }
  const piece = { x: 0, y: centre(r), s: r / GABARITS.piece.l };

  // Autres objets : dans leur bande, et jamais plus de 1/1,8 de la pièce (elle domine)
  const placer = (nom: Exclude<keyof typeof PROFONDEURS_TELEPHONE, "piece">): Place => {
    const g = GABARITS[nom];
    const p = reference(nom);
    const fy = FLOTTEMENT_TELEPHONE.y * vu(nom);
    const bande = p.y > 0 ? { bas: mot.haut + ECART_PORTRAIT, haut: plafond } : { bas: -H + BORD_PORTRAIT, haut: pied - ECART_PORTRAIT };
    const s = Math.min(p.s, r / 1.8 / Math.max(g.l, g.h), (bande.haut - bande.bas - 2 * fy) / (2 * g.h));
    return { x: p.x, y: borne(p.y, bande.bas + g.h * s + fy, bande.haut - g.h * s - fy), s };
  };

  return { piece, appareilPhoto: placer("appareilPhoto"), cle: placer("cle"), ordinateur: placer("ordinateur"), voiture: placer("voiture") };
}
