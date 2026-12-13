// Photo d'annonce (G5-G6) : JPEG, PNG ou WebP de 2 Mo au plus, reconnus à leurs premiers octets (jamais au nom ni
// au type annoncé par le navigateur : un PDF renommé en .jpg est refusé). Avant la mise en ligne, toutes les
// métadonnées sont retirées (EXIF, dont la position GPS, XMP, IPTC, commentaires, textes PNG), sans nouvelle
// dépendance : on relit la structure du fichier et on ne recopie que l'image. Seule l'orientation d'un JPEG est
// gardée (sinon une photo de téléphone s'afficherait couchée), réécrite dans un EXIF minimal qui ne contient rien
// d'autre. Le stockage n'accepte de son côté que ces trois types et 2 Mo (règles du seau, dans la migration).

export const PHOTO_MAX_OCTETS = 2 * 1024 * 1024;
export const TYPES_PHOTO = ["image/jpeg", "image/png", "image/webp"] as const;
export type FormatPhoto = "jpeg" | "png" | "webp";
export const EXTENSIONS: Record<FormatPhoto, string> = { jpeg: "jpg", png: "png", webp: "webp" };
export const TYPES_MIME: Record<FormatPhoto, string> = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

export const MESSAGES_PHOTO = {
  vide: "Choisis une photo.",
  trop: "Ta photo dépasse 2 Mo : réduis-la ou choisis-en une autre.",
  format: "Ce fichier n’est pas une photo JPEG, PNG ou WebP.",
  abimee: "Cette photo semble abîmée : choisis-en une autre.",
} as const;

const egal = (o: Uint8Array, debut: number, octets: number[]) => octets.every((b, i) => o[debut + i] === b);
const ascii = (o: Uint8Array, debut: number, texte: string) => egal(o, debut, [...texte].map((c) => c.charCodeAt(0)));

// Le vrai format, d'après les premiers octets
export function formatPhoto(o: Uint8Array): FormatPhoto | null {
  if (o.length >= 4 && egal(o, 0, [0xff, 0xd8, 0xff])) return "jpeg";
  if (o.length >= 8 && egal(o, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (o.length >= 16 && ascii(o, 0, "RIFF") && ascii(o, 8, "WEBP")) return "webp";
  return null;
}

class PhotoAbimee extends Error {}

function concat(parties: Uint8Array[]): Uint8Array {
  const total = parties.reduce((n, p) => n + p.length, 0);
  const sortie = new Uint8Array(total);
  let i = 0;
  for (const p of parties) {
    sortie.set(p, i);
    i += p.length;
  }
  return sortie;
}

// --- JPEG ---

// L'orientation (balise 0x0112) d'un bloc EXIF, 1 à 8 ; 1 si absente ou illisible
function orientationExif(seg: Uint8Array): number {
  // seg : contenu de l'APP1, après la longueur : "Exif\0\0" puis l'en-tête TIFF
  if (!ascii(seg, 0, "Exif\0\0")) return 1;
  const t = 6;
  const petit = ascii(seg, t, "II");
  if (!petit && !ascii(seg, t, "MM")) return 1;
  const u16 = (i: number) => (petit ? seg[i] | (seg[i + 1] << 8) : (seg[i] << 8) | seg[i + 1]);
  const u32 = (i: number) => (petit ? (seg[i] | (seg[i + 1] << 8) | (seg[i + 2] << 16)) + seg[i + 3] * 2 ** 24 : seg[i] * 2 ** 24 + ((seg[i + 1] << 16) | (seg[i + 2] << 8) | seg[i + 3]));
  const ifd = t + u32(t + 4);
  if (ifd + 2 > seg.length) return 1;
  const n = u16(ifd);
  for (let k = 0; k < n; k++) {
    const e = ifd + 2 + k * 12;
    if (e + 12 > seg.length) break;
    if (u16(e) === 0x0112) {
      const v = u16(e + 8);
      return v >= 1 && v <= 8 ? v : 1;
    }
  }
  return 1;
}

// Un APP1 EXIF minimal qui ne contient que l'orientation
function exifOrientation(v: number): Uint8Array {
  const corps = [
    ..."Exif\0\0".split("").map((c) => c.charCodeAt(0)),
    0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // TIFF, gros-boutiste, IFD0 à 8
    0x00, 0x01, // 1 entrée
    0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, v, 0x00, 0x00, // Orientation, SHORT, 1, valeur
    0x00, 0x00, 0x00, 0x00, // pas d'IFD suivant
  ];
  const longueur = corps.length + 2;
  return new Uint8Array([0xff, 0xe1, longueur >> 8, longueur & 0xff, ...corps]);
}

function nettoyerJpeg(o: Uint8Array): Uint8Array {
  const garde: Uint8Array[] = [o.subarray(0, 2)];
  let orientation = 1;
  let i = 2;
  let exifPose = false;
  while (i < o.length) {
    if (o[i] !== 0xff) throw new PhotoAbimee();
    // Octets de remplissage 0xFF
    while (o[i + 1] === 0xff) i++;
    const marqueur = o[i + 1];
    if (marqueur === undefined) throw new PhotoAbimee();
    if (marqueur === 0xd9) {
      garde.push(o.subarray(i, i + 2));
      break;
    }
    // Marqueurs sans longueur
    if (marqueur === 0x01 || (marqueur >= 0xd0 && marqueur <= 0xd7)) {
      garde.push(o.subarray(i, i + 2));
      i += 2;
      continue;
    }
    if (i + 4 > o.length) throw new PhotoAbimee();
    const longueur = (o[i + 2] << 8) | o[i + 3];
    if (longueur < 2 || i + 2 + longueur > o.length) throw new PhotoAbimee();
    const segment = o.subarray(i, i + 2 + longueur);
    const contenu = o.subarray(i + 4, i + 2 + longueur);

    if (marqueur === 0xe1) {
      // EXIF (GPS, appareil, date…) ou XMP : retirés ; seule l'orientation est relevée
      if (ascii(contenu, 0, "Exif\0\0")) orientation = orientationExif(contenu);
    } else if (marqueur === 0xe2 && ascii(contenu, 0, "ICC_PROFILE\0")) {
      garde.push(segment); // profil de couleur : nécessaire au rendu, ne dit rien de la personne
    } else if (marqueur === 0xee && ascii(contenu, 0, "Adobe")) {
      garde.push(segment); // nécessaire au décodage de certains JPEG
    } else if ((marqueur >= 0xe1 && marqueur <= 0xef) || marqueur === 0xfe) {
      // autres APPn (IPTC, Photoshop, données d'appareil) et commentaires : retirés
    } else {
      // L'orientation, juste après l'APP0 (ou au début), avant les tables de l'image
      if (!exifPose && marqueur !== 0xe0) {
        if (orientation !== 1) garde.push(exifOrientation(orientation));
        exifPose = true;
      }
      garde.push(segment);
      if (marqueur === 0xda) {
        // Début des données de l'image : tout le reste est recopié tel quel
        garde.push(o.subarray(i + 2 + longueur));
        return concat(garde);
      }
    }
    i += 2 + longueur;
  }
  throw new PhotoAbimee();
}

// --- PNG ---

const PNG_RETIRES = new Set(["eXIf", "tEXt", "zTXt", "iTXt", "tIME"]);

function nettoyerPng(o: Uint8Array): Uint8Array {
  const garde: Uint8Array[] = [o.subarray(0, 8)];
  let i = 8;
  let premier = true;
  while (i + 12 <= o.length) {
    const longueur = ((o[i] << 24) >>> 0) + ((o[i + 1] << 16) | (o[i + 2] << 8) | o[i + 3]);
    const type = String.fromCharCode(o[i + 4], o[i + 5], o[i + 6], o[i + 7]);
    const fin = i + 12 + longueur;
    if (fin > o.length) throw new PhotoAbimee();
    if (premier && type !== "IHDR") throw new PhotoAbimee();
    premier = false;
    if (!PNG_RETIRES.has(type)) garde.push(o.subarray(i, fin));
    i = fin;
    if (type === "IEND") return concat(garde);
  }
  throw new PhotoAbimee();
}

// --- WebP ---

function nettoyerWebp(o: Uint8Array): Uint8Array {
  const garde: Uint8Array[] = [];
  let i = 12;
  let vp8x: Uint8Array | null = null;
  let image = false;
  const fin = Math.min(o.length, 8 + (o[4] | (o[5] << 8) | (o[6] << 16)) + o[7] * 2 ** 24);
  while (i + 8 <= fin) {
    const type = String.fromCharCode(o[i], o[i + 1], o[i + 2], o[i + 3]);
    const longueur = o[i + 4] | (o[i + 5] << 8) | (o[i + 6] << 16) | (o[i + 7] << 24);
    const bout = i + 8 + longueur + (longueur % 2);
    if (longueur < 0 || i + 8 + longueur > o.length) throw new PhotoAbimee();
    const morceau = o.slice(i, Math.min(bout, o.length));
    if (type === "EXIF" || type === "XMP ") {
      // retirés
    } else {
      if (type === "VP8X") vp8x = morceau;
      if (type === "VP8 " || type === "VP8L" || type === "ANIM") image = true;
      garde.push(morceau);
    }
    i = bout;
  }
  if (!image) throw new PhotoAbimee();
  // Les drapeaux EXIF (0x08) et XMP (0x04) de l'en-tête étendu sont éteints
  if (vp8x) vp8x[8] &= ~0x0c;
  const corps = concat(garde);
  const taille = corps.length + 4;
  const entete = new Uint8Array([0x52, 0x49, 0x46, 0x46, taille & 0xff, (taille >> 8) & 0xff, (taille >> 16) & 0xff, (taille >>> 24) & 0xff, 0x57, 0x45, 0x42, 0x50]);
  return concat([entete, corps]);
}

export type PhotoVerifiee = { ok: true; octets: Uint8Array; format: FormatPhoto } | { ok: false; erreur: string };

// Vérifie une photo envoyée et renvoie sa version nettoyée, prête pour le stockage
export function verifierPhoto(o: Uint8Array | null | undefined): PhotoVerifiee {
  if (!o || o.length === 0) return { ok: false, erreur: MESSAGES_PHOTO.vide };
  if (o.length > PHOTO_MAX_OCTETS) return { ok: false, erreur: MESSAGES_PHOTO.trop };
  const format = formatPhoto(o);
  if (!format) return { ok: false, erreur: MESSAGES_PHOTO.format };
  try {
    const octets = format === "jpeg" ? nettoyerJpeg(o) : format === "png" ? nettoyerPng(o) : nettoyerWebp(o);
    return { ok: true, octets, format };
  } catch {
    return { ok: false, erreur: MESSAGES_PHOTO.abimee };
  }
}

// Le chemin d'une photo dans le stockage : le dossier de l'annonce, puis un nom tiré au hasard (UUID)
const CHEMIN = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

export function cheminPhoto(annonce: string, nom: string, format: FormatPhoto) {
  return `${annonce}/${nom}.${EXTENSIONS[format]}`;
}

export function typeDuChemin(chemin: string): string | null {
  const m = CHEMIN.exec(chemin);
  if (!m) return null;
  return m[2] === "jpg" ? "image/jpeg" : m[2] === "png" ? "image/png" : "image/webp";
}

export const SEAU_PHOTOS = "photos-annonces";
