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
// Retours du 05/11 : les objets autres que la pièce sont plus grands (la clé surtout), juste assez pour que la
// pièce domine encore (1,8 fois le plus gros) ; la pièce ne change pas.
export const GABARITS = {
  piece: { l: 1.35, h: 1.35, s: 0.6 },
  appareilPhoto: { l: 1.04, h: 0.95, s: 0.64 },
  cle: { l: 0.95, h: 0.5, s: 0.7 },
  lecture: { l: 0.8, h: 0.8, s: 0.5 },
  ordinateur: { l: 1.12, h: 0.85, s: 0.6 },
  voiture: { l: 1.25, h: 0.87, s: 0.535 },
};
type Nom = keyof typeof GABARITS;
// Tailles validées en A2 : un objet ne descend jamais sous ces repères pour changer de place ou être caché,
// pour que les dispositions validées (ordinateur, tablettes) restent les mêmes ; seule sa taille peut grandir.
export const TAILLES_A2: Record<Nom, number> = { piece: 0.6, appareilPhoto: 0.56, cle: 0.5, lecture: 0.41, ordinateur: 0.5, voiture: 0.48 };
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
  appareilPhoto: { p: [-1.55, 2.49, 0], s: 0.42 },
  cle: { p: [-1.35, -2.05, 0], s: 0.54 },
  ordinateur: { p: [1.56, 2.52, -0.3], s: 0.38 },
  voiture: { p: [1.32, -2.1, 0.2], s: 0.41 },
};

const HAUTEUR_MOT_REFERENCE = 3.23; // hauteur du mot à 1 440 × 900
// Taille minimale d'un objet dans sa place habituelle (part de sa taille normale) : en dessous, il change de place
export const TAILLE_MINIMALE = 0.8;
const BORD = 0.1;
// Bouton pause, en bas à droite de la zone 3D sur ordinateur (44 px, marge comprise) : rien ne se pose dessus
const RESERVE_PAUSE = 0.6;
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
  let appareilPhoto = { x: mot.gauche - ECART - GABARITS.appareilPhoto.l * sPhoto - FLOTTEMENT.x, y: (hautLettres + mot.bas) / 2, s: sPhoto };

  // Voiture : dans la marge à droite du mot, en haut des lettres
  const sVoiture = echelle("voiture", L - mot.droite - ECART);
  let voiture = { x: mot.droite + ECART + GABARITS.voiture.l * sVoiture + FLOTTEMENT.x, y: hautLettres - GABARITS.voiture.h * sVoiture - FLOTTEMENT.y, s: sVoiture };

  // Clé et bouton lecture : dans la bande au-dessus des lettres (au-dessus du R et du K, loin de l'accent).
  // Si l'écran est trop peu haut pour cette bande, la clé passe à gauche entre le mot et les boutons,
  // et le bouton lecture est caché : la pièce occupe le pied du mot à droite.
  // Bande : tout l'espace libre au-dessus des lettres, jusqu'au haut de la zone 3D (05/11 : la clé et le bouton
  // lecture grandissent quand l'écran est haut, au lieu de rester serrés contre le mot)
  const bande = Math.max(Math.min(mot.haut, H), H - BORD) - hautLettres;
  const yBande = hautLettres + bande / 2;
  const assezDePlace = (nom: Nom) => echelle(nom, Infinity, bande) >= 0.6 * TAILLES_A2[nom] * f;

  let cle: Place;
  if (assezDePlace("cle")) {
    // La clé s'écarte un peu vers la gauche (05/11), au-dessus du T et du R
    cle = { x: mot.gauche + 0.2 * largeurMot, y: yBande, s: echelle("cle", Infinity, bande) };
  } else {
    const sCle = echelle("cle", Infinity, mot.bas - actions.haut);
    cle = { x: Math.min((-L + accroche.gauche) / 2, accroche.gauche - marge - GABARITS.cle.l * sCle - FLOTTEMENT.x), y: (mot.bas + actions.haut) / 2, s: sCle };
  }

  const lecture = assezDePlace("lecture") ? { x: mot.gauche + 0.59 * largeurMot, y: yBande, s: echelle("lecture", Infinity, bande) } : null;

  // Ordinateur portable : à gauche des boutons, à leur hauteur
  const sOrdi = echelle("ordinateur");
  let ordinateur = {
    x: Math.max(actions.gauche - marge - GABARITS.ordinateur.l * sOrdi - FLOTTEMENT.x, -L + GABARITS.ordinateur.l * sOrdi + FLOTTEMENT.x),
    y: (actions.haut + actions.bas) / 2,
    s: sOrdi,
  };

  // Tablette en paysage et petit ordinateur : le mot prend presque toute la largeur, et ses marges sont trop
  // étroites. Un objet qui y perdrait plus d'un quart de sa taille normale (TAILLE_MINIMALE) va sous le mot :
  // à gauche, dans la colonne de l'ordinateur (appareil photo au-dessus, ordinateur posé en bas, clé entre
  // les deux si elle ne tient pas au-dessus du mot) ; à droite, sous la pièce de troc (voiture).
  const petit = (nom: Nom, s: number) => s < TAILLE_MINIMALE * TAILLES_A2[nom] * f;
  const colonneGauche = { gauche: -L + BORD, droite: Math.min(accroche.gauche, actions.gauche) - marge };
  const largeurColonne = colonneGauche.droite - colonneGauche.gauche;
  const dansColonne = (nom: Nom, s: number, x: number) => borne(x, colonneGauche.gauche + GABARITS[nom].l * s + FLOTTEMENT.x, colonneGauche.droite - GABARITS[nom].l * s - FLOTTEMENT.x);
  const hautEncombre = (nom: Nom, p: Place) => p.y + GABARITS[nom].h * p.s + FLOTTEMENT.y;

  // L'ordinateur descend au pied de la zone ; les objets déplacés à gauche se posent au-dessus de lui, jusqu'au
  // bas du mot, l'un sur l'autre ou côte à côte : la disposition où le plus petit d'entre eux est le plus grand
  const ordinateurEnBas = { ...ordinateur, y: Math.min(ordinateur.y, -H + BORD + GABARITS.ordinateur.h * ordinateur.s + FLOTTEMENT.y) };
  const colonne = (noms: Nom[]): Partial<Record<Nom, Place>> => {
    const zone = { bas: hautEncombre("ordinateur", ordinateurEnBas) + ECART, haut: mot.bas - ECART };
    const hauteur = zone.haut - zone.bas;
    const pile: Partial<Record<Nom, Place>> = {};
    let bas = zone.bas;
    for (const nom of noms) {
      const s = echelle(nom, largeurColonne, (hauteur - ECART * (noms.length - 1)) / noms.length);
      const y = bas + GABARITS[nom].h * s + FLOTTEMENT.y;
      pile[nom] = { x: dansColonne(nom, s, ordinateur.x), y, s };
      bas = y + GABARITS[nom].h * s + FLOTTEMENT.y + ECART;
    }
    const cote: Partial<Record<Nom, Place>> = {};
    const total = noms.reduce((t, nom) => t + GABARITS[nom].l, 0);
    let gauche = colonneGauche.gauche;
    for (const nom of noms) {
      const largeur = (largeurColonne - ECART * (noms.length - 1)) * (GABARITS[nom].l / total);
      cote[nom] = { x: gauche + largeur / 2, y: (zone.bas + zone.haut) / 2, s: echelle(nom, largeur, hauteur) };
      gauche += largeur + ECART;
    }
    return noms.length > 1 && plusPetit(cote, noms) > plusPetit(pile, noms) ? cote : pile;
  };
  // Part de sa taille normale gardée par l'objet le plus réduit
  const plusPetit = (places: Partial<Record<Nom, Place>>, noms: Nom[]) => Math.min(...noms.map((nom) => places[nom]!.s / (TAILLES_A2[nom] * f)));

  // Voiture : sous la pièce de troc (au-dessus du bouton pause, en bas à droite), ou sous les boutons
  const voitureEnBas = () => {
    let meilleure: Place = voiture;
    const sousPiece = { gauche: Math.max(accroche.droite, actions.droite) + marge, droite: L - BORD, haut: piece.y - GABARITS.piece.l * piece.s - BALANCEMENT_PIECE.ordinateur - ECART, bas: -H + BORD + RESERVE_PAUSE };
    const sousBoutons = { gauche: actions.gauche, droite: Math.min(actions.droite, piece.x - GABARITS.piece.l * piece.s - BALANCEMENT_PIECE.ordinateur - marge), haut: actions.bas - ECART, bas: -H + BORD };
    for (const z of [sousPiece, sousBoutons]) {
      const s = echelle("voiture", z.droite - z.gauche, z.haut - z.bas);
      if (s <= meilleure.s) continue;
      const x = borne(z === sousPiece ? piece.x : (z.gauche + z.droite) / 2, z.gauche + GABARITS.voiture.l * s + FLOTTEMENT.x, z.droite - GABARITS.voiture.l * s - FLOTTEMENT.x);
      meilleure = { x, y: z.haut - GABARITS.voiture.h * s - FLOTTEMENT.y, s };
    }
    return meilleure;
  };

  const aGauche = [petit("appareilPhoto", sPhoto) ? "appareilPhoto" : null, assezDePlace("cle") ? null : "cle"].filter(Boolean) as Nom[];
  const voiturePetite = petit("voiture", sVoiture);
  if (aGauche.length || voiturePetite) {
    // Deux essais : voiture à droite (sous la pièce ou les boutons), ou voiture dans la colonne de gauche
    const essais: { places: Partial<Record<Nom, Place>>; noms: Nom[] }[] = [];
    const droite = voiturePetite ? voitureEnBas() : voiture;
    essais.push({ places: { ...(aGauche.length ? colonne(aGauche) : {}), voiture: droite }, noms: [...aGauche, "voiture"] });
    if (voiturePetite) {
      const noms = [...aGauche, "voiture"] as Nom[];
      essais.push({ places: colonne(noms), noms });
    }
    const choix = essais.reduce((a, b) => (plusPetit(b.places, b.noms) > plusPetit(a.places, a.noms) ? b : a));
    const p = choix.places;
    let colonneOccupee = Boolean(p.cle);
    if (p.cle) cle = p.cle;
    if (p.appareilPhoto && p.appareilPhoto.s > appareilPhoto.s) {
      appareilPhoto = p.appareilPhoto;
      colonneOccupee = true;
    }
    if (p.voiture && p.voiture.s > voiture.s) {
      voiture = p.voiture;
      if (p.voiture !== droite) colonneOccupee = true;
    }
    // L'ordinateur ne descend que si un objet s'est posé au-dessus de lui
    if (colonneOccupee) ordinateur = ordinateurEnBas;
  }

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
