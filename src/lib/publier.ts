// Règles du formulaire « Publier une annonce » (B2), les mêmes à l'écran (aide pendant la saisie) et sur le
// serveur. La base applique les mêmes règles (migration *_annonces.sql, B1) : c'est elle qui protège ; un test
// vérifie que l'appli et la base rendent le même verdict.
import { CATEGORIES, DESCRIPTION_MAX, DESCRIPTION_MIN, MOTIF_UNIVERS, TITRE_MAX, TITRE_MIN, TYPES_ANNONCE, UNIVERS_MAX, UNIVERS_MIN, miseEnFormeUnivers, universDeBase } from "./annonces";

// univers : l'univers libre d'une annonce « Autre » (26/11), vide sinon
export type ChampsAnnonce = { type: string; categorie: string; titre: string; description: string; univers?: string };
export type ErreursAnnonce = Partial<Record<keyof ChampsAnnonce, string>>;
// État de l'écran, renvoyé par l'action serveur quand l'annonce n'est pas publiée (sinon : la fiche s'ouvre)
export type EtatPublication = { statut: "saisie"; valeurs?: ChampsAnnonce; erreurs?: ErreursAnnonce; message?: string };

export const MESSAGE_COORDONNEES = "Pas de coordonnées dans l’annonce (email, numéro, lien, @pseudo) : elles ne sont partagées qu’après ton accord.";

// Longueur en caractères, comme la base (char_length) : un accent ou un emoji compte pour un
export const longueur = (texte: string) => [...texte].length;

// Mêmes motifs que public.contient_coordonnees (B1) : @pseudo ou email, numéro (9 chiffres ou plus, séparés au
// plus par 2 espaces, points, tirets ou parenthèses), lien (http://, www., site.fr, site.xx/…)
const MOTIFS_COORDONNEES = [
  /@[\p{L}\p{N}_]/u,
  /[0-9](?:[ .()-]{0,2}[0-9]){8,}/,
  /(?:https?|ftp):\/\/|www\./i,
  /[\p{L}\p{N}-]\.(?:com|fr|net|org|io|ee|ly|gg|tv|eu|info|xyz)(?![\p{L}\p{N}_])/iu,
  /[\p{L}\p{N}-]\.\p{L}{2,6}\//u,
];

export function contientCoordonnees(texte: string): boolean {
  return MOTIFS_COORDONNEES.some((motif) => motif.test(texte));
}

// Lot D : le texte envoyé à l'IA de rédaction ne contient jamais de coordonnées. Chacune est remplacée par
// « [coordonnée retirée] » avant l'envoi (email ou @pseudo, lien, site, numéro, avec un éventuel +33).
export const COORDONNEE_RETIREE = "[coordonnée retirée]";
// Coordonnées déguisées (check-up des IA, lot E) : numéro écrit en lettres (« zéro six douze… », 5 nombres ou plus
// à la suite), email masqué (« lea point martin arobase gmail point com », « sam[at]example[dot]com ») et
// pseudo de réseau annoncé (« insta : lea.photo », « ajoute-moi sur snap sam_92 »)
const NOMBRE_EN_LETTRES = "(?:z[ée]ro|un|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|quarante|cinquante|soixante|cent|[0-9]{1,2})";
const SEPARE = "(?:point|dot|\\[dot\\]|\\(dot\\)|\\{dot\\}|\\.)";
const MOTIFS_DEGUISES = [
  new RegExp(`(?<![\\p{L}\\p{N}])${NOMBRE_EN_LETTRES}(?:[\\s,.-]+(?:et[\\s-]+)?${NOMBRE_EN_LETTRES}){4,}(?![\\p{L}\\p{N}])`, "giu"),
  new RegExp(`[\\p{L}\\p{N}_%+-]+(?:\\s*${SEPARE}\\s*[\\p{L}\\p{N}_-]+)*\\s*(?:arobase|arrobase|\\[at\\]|\\(at\\)|\\{at\\}|\\[arobase\\]|\\(arobase\\))\\s*[\\p{L}\\p{N}_-]+(?:\\s*${SEPARE}\\s*[\\p{L}\\p{N}_-]+)*`, "giu"),
  /(?<![\p{L}\p{N}])(?:insta(?:gram)?|ig|snap(?:chat)?|tiktok|discord|telegram|whats\s?app|facebook|fb|twitter|linkedin)\s*(?::|=|->|→|c'?est|c’est)\s*@?[\p{L}\p{N}._-]+/giu,
  /(?<![\p{L}\p{N}])(?:sur|on|via)\s+(?:insta(?:gram)?|snap(?:chat)?|discord|telegram|tiktok|whats\s?app|facebook|fb)\s+@?[\p{L}\p{N}._-]*[._\d][\p{L}\p{N}._-]*/giu,
];
const MOTIFS_A_MASQUER = [
  ...MOTIFS_DEGUISES,
  /(?:https?|ftp):\/\/\S+|www\.\S+/giu,
  /[\p{L}\p{N}._%+-]*@[\p{L}\p{N}._-]*[\p{L}\p{N}_]/gu,
  /[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.(?:com|fr|net|org|io|ee|ly|gg|tv|eu|info|xyz)(?![\p{L}\p{N}_])(?:\/\S*)?/giu,
  /[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,6}\/\S*/gu,
  /\+?[0-9](?:[ .()-]{0,2}[0-9]){8,}/g,
];

export function masquerCoordonnees(texte: string): string {
  return MOTIFS_A_MASQUER.reduce((resultat, motif) => resultat.replace(motif, COORDONNEE_RETIREE), texte);
}

const texte = (v: unknown) => (typeof v === "string" ? v : "");
const nombre = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

// Titre : une seule ligne, espaces en trop retirés. Description : retours à la ligne gardés (format Unix), aucun
// autre caractère de contrôle. Les accents tapés en deux morceaux sont réunis (Unicode NFC) avant de compter.
function nettoyerTitre(brut: unknown) {
  return texte(brut).normalize("NFC").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
}

function nettoyerDescription(brut: unknown) {
  return texte(brut)
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim();
}

function erreurLongueur(valeur: string, min: number, max: number, nom: string): string | undefined {
  const n = longueur(valeur);
  if (n < min) return `${nom} doit faire ${nombre(min)} caractères au moins (${nombre(n)} pour l’instant).`;
  if (n > max) return `${nom} doit faire ${nombre(max)} caractères au plus (${nombre(n)} pour l’instant).`;
}

export function validerAnnonce(brut: { type: unknown; categorie: unknown; titre: unknown; description: unknown; univers?: unknown }) {
  const valeurs: ChampsAnnonce = {
    type: texte(brut.type),
    categorie: texte(brut.categorie),
    titre: nettoyerTitre(brut.titre),
    description: nettoyerDescription(brut.description),
  };
  const erreurs: ErreursAnnonce = {};

  if (!TYPES_ANNONCE.some((t) => t.id === valeurs.type)) erreurs.type = "Choisis « Talent » ou « Besoin ».";
  if (!CATEGORIES.some((c) => c.id === valeurs.categorie)) erreurs.categorie = "Choisis une catégorie.";

  // Univers libre : seulement sous « Autre » ; un nom d'univers de base devient cette catégorie
  const univers = miseEnFormeUnivers(texte(brut.univers));
  if (univers && valeurs.categorie === "autre") {
    const deBase = universDeBase(univers);
    if (deBase) valeurs.categorie = deBase;
    else {
      valeurs.univers = univers;
      const n = longueur(univers);
      if (n < UNIVERS_MIN || n > UNIVERS_MAX) erreurs.univers = `Ton univers doit faire de ${UNIVERS_MIN} à ${UNIVERS_MAX} caractères.`;
      else if (contientCoordonnees(univers)) erreurs.univers = MESSAGE_COORDONNEES;
      else if (!MOTIF_UNIVERS.test(univers)) erreurs.univers = "Ton univers : des lettres, des chiffres, des espaces ou des tirets seulement.";
    }
  }

  if (!valeurs.titre) erreurs.titre = "Donne un titre à ton annonce.";
  else erreurs.titre = erreurLongueur(valeurs.titre, TITRE_MIN, TITRE_MAX, "Ton titre") ?? (contientCoordonnees(valeurs.titre) ? MESSAGE_COORDONNEES : undefined);

  if (!valeurs.description) erreurs.description = "Décris ton annonce.";
  else
    erreurs.description =
      erreurLongueur(valeurs.description, DESCRIPTION_MIN, DESCRIPTION_MAX, "Ta description") ?? (contientCoordonnees(valeurs.description) ? MESSAGE_COORDONNEES : undefined);

  for (const nom of Object.keys(erreurs) as (keyof ChampsAnnonce)[]) if (!erreurs[nom]) delete erreurs[nom];
  return { valeurs, erreurs, valide: Object.keys(erreurs).length === 0 };
}

// Message pour les lecteurs d'écran, seulement près de la limite (10 caractères ou moins) ou au-delà
export function annonceLimite(nom: string, n: number, max: number): string {
  const reste = max - n;
  if (reste > 10) return "";
  if (reste > 0) return `${nom} : plus que ${reste} caractère${reste > 1 ? "s" : ""}.`;
  if (reste === 0) return `${nom} : limite atteinte.`;
  return `${nom} : ${-reste} caractère${-reste > 1 ? "s" : ""} de trop.`;
}
