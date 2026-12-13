// @vitest-environment node
import { describe, expect, test } from "vitest";
import { cheminPhoto, formatPhoto, MESSAGES_PHOTO, PHOTO_MAX_OCTETS, typeDuChemin, verifierPhoto } from "../src/lib/photo";
import { JPEG_BASE64, PNG_BASE64, WEBP_BASE64 } from "./fixtures/photos";

// G5-G6 : la photo est reconnue à ses octets (un faux .jpg est refusé), 2 Mo au plus, et toutes ses métadonnées
// (dont la position GPS) sont retirées avant la mise en ligne. Images réelles faites par Chromium, auxquelles on
// ajoute des métadonnées comme un téléphone le ferait.
const octets = (b64: string) => new Uint8Array(Buffer.from(b64, "base64"));
const texte = (o: Uint8Array) => Buffer.from(o).toString("latin1");
const contient = (o: Uint8Array, s: string) => texte(o).includes(s);

// Un bloc EXIF gros-boutiste comme celui d'un téléphone : orientation, marque de l'appareil, et position GPS
// (Paris, 48°51' N 2°21' E), avec la chaîne « GPSLAT48.8566 » pour la retrouver dans les octets.
function app1Exif(orientation: number): Uint8Array {
  const marque = [..."TelephoneX\0"].map((c) => c.charCodeAt(0));
  const gpsTexte = [..."GPSLAT48.8566\0"].map((c) => c.charCodeAt(0));
  const tiff: number[] = [0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08];
  const nEntrees = 3;
  const ifd0Taille = 2 + nEntrees * 12 + 4;
  const marqueDebut = 8 + ifd0Taille;
  const gpsIfd = marqueDebut + marque.length;
  const gpsTexteDebut = gpsIfd + 2 + 12 + 4;
  const u16 = (v: number) => [v >> 8, v & 0xff];
  const u32 = (v: number) => [(v >>> 24) & 0xff, (v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff];
  tiff.push(...u16(nEntrees));
  tiff.push(...u16(0x010f), ...u16(2), ...u32(marque.length), ...u32(marqueDebut)); // Make
  tiff.push(...u16(0x0112), ...u16(3), ...u32(1), ...u16(orientation), 0, 0); // Orientation
  tiff.push(...u16(0x8825), ...u16(4), ...u32(1), ...u32(gpsIfd)); // pointeur GPS
  tiff.push(...u32(0));
  tiff.push(...marque);
  tiff.push(...u16(1), ...u16(0x0002), ...u16(2), ...u32(gpsTexte.length), ...u32(gpsTexteDebut), ...u32(0)); // GPSLatitude (texte pour le test)
  tiff.push(...gpsTexte);
  const corps = [..."Exif\0\0"].map((c) => c.charCodeAt(0)).concat(tiff);
  const longueur = corps.length + 2;
  return new Uint8Array([0xff, 0xe1, longueur >> 8, longueur & 0xff, ...corps]);
}

function segment(marqueur: number, contenu: string): Uint8Array {
  const c = [...contenu].map((x) => x.charCodeAt(0));
  const l = c.length + 2;
  return new Uint8Array([0xff, marqueur, l >> 8, l & 0xff, ...c]);
}

const joindre = (...p: Uint8Array[]) => new Uint8Array(Buffer.concat(p.map((x) => Buffer.from(x))));

// Le JPEG de Chromium, avec un EXIF GPS, un XMP, un IPTC et un commentaire glissés après l'APP0
function jpegDeTelephone(orientation = 6) {
  const j = octets(JPEG_BASE64);
  const app0Fin = 4 + ((j[4] << 8) | j[5]);
  return joindre(j.subarray(0, app0Fin), app1Exif(orientation), segment(0xe1, "http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>GPSXMP 48.85</x:xmpmeta>"), segment(0xed, "Photoshop 3.0\0IPTC ville Paris"), segment(0xfe, "Commentaire : rue de Rivoli"), j.subarray(app0Fin));
}

function chunkPng(type: string, contenu: string): Uint8Array {
  const c = Buffer.from(contenu, "latin1");
  const b = Buffer.alloc(12 + c.length);
  b.writeUInt32BE(c.length, 0);
  b.write(type, 4, "latin1");
  c.copy(b, 8);
  return new Uint8Array(b); // le CRC n'est pas relu par le nettoyage
}

function chunkWebp(type: string, contenu: string): Uint8Array {
  const c = Buffer.from(contenu, "latin1");
  const b = Buffer.alloc(8 + c.length + (c.length % 2));
  b.write(type, 0, "latin1");
  b.writeUInt32LE(c.length, 4);
  c.copy(b, 8);
  return new Uint8Array(b);
}

function webpDeTelephone() {
  const w = Buffer.from(octets(WEBP_BASE64));
  w[20] |= 0x0c; // drapeaux EXIF et XMP allumés dans le VP8X
  const corps = Buffer.concat([w.subarray(12), Buffer.from(chunkWebp("EXIF", "Exif\0\0GPSLAT48.8566")), Buffer.from(chunkWebp("XMP ", "<x:xmpmeta>GPSXMP</x:xmpmeta>"))]);
  const entete = Buffer.from(w.subarray(0, 12));
  entete.writeUInt32LE(corps.length + 4, 4);
  return new Uint8Array(Buffer.concat([entete, corps]));
}

describe("G5 : formats et taille", () => {
  test("JPEG, PNG et WebP reconnus à leurs octets", () => {
    expect(formatPhoto(octets(JPEG_BASE64))).toBe("jpeg");
    expect(formatPhoto(octets(PNG_BASE64))).toBe("png");
    expect(formatPhoto(octets(WEBP_BASE64))).toBe("webp");
    for (const b64 of [JPEG_BASE64, PNG_BASE64, WEBP_BASE64]) expect(verifierPhoto(octets(b64)).ok).toBe(true);
  });

  test("un PDF renommé en .jpg, un GIF, un SVG, un texte ou un fichier vide sont refusés", () => {
    const faux = ["%PDF-1.7\n1 0 obj << /Type /Catalog >>", "GIF89a\u0001\u0000\u0001\u0000", '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', "Bonjour"];
    for (const f of faux) expect(verifierPhoto(new Uint8Array(Buffer.from(f)))).toEqual({ ok: false, erreur: MESSAGES_PHOTO.format });
    expect(verifierPhoto(new Uint8Array())).toEqual({ ok: false, erreur: MESSAGES_PHOTO.vide });
    expect(verifierPhoto(null)).toEqual({ ok: false, erreur: MESSAGES_PHOTO.vide });
  });

  test("plus de 2 Mo : refusé, même un vrai JPEG", () => {
    const gros = new Uint8Array(PHOTO_MAX_OCTETS + 1);
    gros.set(octets(JPEG_BASE64));
    expect(verifierPhoto(gros)).toEqual({ ok: false, erreur: MESSAGES_PHOTO.trop });
  });

  test("un JPEG coupé ou un faux en-tête suivi de n'importe quoi : « abîmée »", () => {
    const j = octets(JPEG_BASE64);
    expect(verifierPhoto(j.subarray(0, 40))).toEqual({ ok: false, erreur: MESSAGES_PHOTO.abimee });
    expect(verifierPhoto(new Uint8Array([0xff, 0xd8, 0xff, 0x00, 0x01, 0x02]))).toEqual({ ok: false, erreur: MESSAGES_PHOTO.abimee });
    expect(verifierPhoto(new Uint8Array([...Buffer.from("RIFF\u0008\u0000\u0000\u0000WEBPJUNK")]))).toEqual({ ok: false, erreur: MESSAGES_PHOTO.abimee });
  });
});

describe("G6 : métadonnées et position GPS retirées", () => {
  test("JPEG : EXIF (GPS, appareil), XMP, IPTC et commentaire retirés ; orientation, profil de couleur et image gardés", () => {
    const avant = jpegDeTelephone(6);
    for (const s of ["GPSLAT", "TelephoneX", "GPSXMP", "IPTC", "Rivoli"]) expect(contient(avant, s)).toBe(true);
    const r = verifierPhoto(avant);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    for (const s of ["GPSLAT", "TelephoneX", "GPSXMP", "IPTC", "Rivoli", "xap/1.0"]) expect(contient(r.octets, s), s).toBe(false);
    expect(contient(r.octets, "ICC_PROFILE")).toBe(true);
    // L'orientation 6 (photo prise en portrait) est réécrite dans un EXIF minimal
    expect(contient(r.octets, "Exif")).toBe(true);
    const i = texte(r.octets).indexOf("Exif");
    expect(r.octets.subarray(i, i + 30).includes(6)).toBe(true);
    expect(r.octets.length).toBeLessThan(avant.length);
    // Les données de l'image sont recopiées octet pour octet
    const j = octets(JPEG_BASE64);
    const sos = texte(j).indexOf("\xff\xda");
    expect(Buffer.from(r.octets).subarray(-(j.length - sos)).equals(Buffer.from(j.subarray(sos)))).toBe(true);
  });

  test("JPEG sans orientation particulière : aucun EXIF du tout", () => {
    const r = verifierPhoto(jpegDeTelephone(1));
    expect(r.ok && contient(r.octets, "Exif")).toBe(false);
  });

  test("le nettoyage d'un JPEG déjà propre ne change rien", () => {
    const j = octets(JPEG_BASE64);
    const r = verifierPhoto(j);
    expect(r.ok && Buffer.from(r.octets).equals(Buffer.from(j))).toBe(true);
  });

  test("PNG : eXIf, textes et date retirés, image gardée", () => {
    const p = octets(PNG_BASE64);
    const ihdrFin = 8 + 25;
    const avant = joindre(p.subarray(0, ihdrFin), chunkPng("eXIf", "MM\0*GPSLAT48.8566"), chunkPng("tEXt", "Comment\0chez moi"), chunkPng("iTXt", "XML:com.adobe.xmp\0\0\0\0\0GPSXMP"), chunkPng("tIME", "\x07\xea\x0c\x0d\x0a\x00\x00"), p.subarray(ihdrFin));
    const r = verifierPhoto(avant);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    for (const s of ["GPSLAT", "chez moi", "GPSXMP", "tIME", "eXIf"]) expect(contient(r.octets, s), s).toBe(false);
    expect(Buffer.from(r.octets).equals(Buffer.from(p))).toBe(true);
  });

  test("WebP : blocs EXIF et XMP retirés, drapeaux éteints, taille du fichier recalculée", () => {
    const avant = webpDeTelephone();
    expect(contient(avant, "GPSLAT")).toBe(true);
    const r = verifierPhoto(avant);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(contient(r.octets, "GPSLAT") || contient(r.octets, "GPSXMP")).toBe(false);
    expect(r.octets[20] & 0x0c).toBe(0);
    expect(Buffer.from(r.octets).readUInt32LE(4)).toBe(r.octets.length - 8);
    expect(Buffer.from(r.octets).equals(Buffer.from(octets(WEBP_BASE64)))).toBe(true);
  });
});

describe("Chemin dans le stockage", () => {
  test("dossier de l'annonce, nom au hasard, extension du vrai format ; tout autre chemin est refusé", () => {
    const a = "8f6c2a3e-1b4d-4c5e-9f00-112233445566";
    const n = "0b9e5f4a-7d1c-4e2b-8a3f-665544332211";
    expect(cheminPhoto(a, n, "jpeg")).toBe(`${a}/${n}.jpg`);
    expect(typeDuChemin(`${a}/${n}.webp`)).toBe("image/webp");
    for (const mauvais of [`${a}/${n}.pdf`, `../${a}/${n}.jpg`, `${a}/photo.jpg`, `${a}/${n}.jpg/../x`]) expect(typeDuChemin(mauvais)).toBeNull();
  });
});
