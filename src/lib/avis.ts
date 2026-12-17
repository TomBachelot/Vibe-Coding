// Avis (H1) : une note de 1 à 5 et un commentaire facultatif de 300 caractères au plus, sans coordonnée (il
// s'affiche sur le profil public). La base applique les mêmes règles (migration *_avis.sql) et pose elle-même la
// personne notée : l'autre personne de la demande acceptée.
import { contientCoordonnees, longueur } from "./publier";

export const AVIS_COMMENTAIRE_MAX = 300;
export const NOTES = [1, 2, 3, 4, 5] as const;
export const LIBELLES_NOTE: Record<number, string> = { 1: "Décevant", 2: "Moyen", 3: "Bien", 4: "Très bien", 5: "Parfait" };

export type EtatAvis = { statut: "saisie" | "publie"; note?: number; commentaire?: string; erreur?: string };
// exemple : avis d'exemple entre profils d'exemple (migration du site vivant), toujours affiché avec la pastille
export type AvisPublic = { note: number; commentaire: string | null; prenom_auteur: string; cree_le: string; exemple?: boolean };

// Un profil d'exemple n'a reçu que des avis d'exemple (ils ne viennent que d'autres profils d'exemple)
export function profilDExemple(avis: AvisPublic[]): boolean {
  return avis.some((a) => a.exemple);
}

export function validerAvis(note: unknown, commentaire: unknown): { note: number; commentaire: string | null; erreur?: string } {
  const n = Number(note);
  const texte = (typeof commentaire === "string" ? commentaire : "")
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim();
  const c = texte || null;
  if (!Number.isInteger(n) || n < 1 || n > 5) return { note: 0, commentaire: c, erreur: "Choisis une note de 1 à 5." };
  if (c && longueur(c) > AVIS_COMMENTAIRE_MAX) return { note: n, commentaire: c, erreur: `Ton commentaire doit faire 300 caractères au plus (${longueur(c)} pour l’instant).` };
  if (c && contientCoordonnees(c)) return { note: n, commentaire: c, erreur: "Pas de coordonnées dans un avis : il s’affiche sur le profil public." };
  return { note: n, commentaire: c };
}

// Moyenne affichée sur le profil public, à une décimale (« 4,5 »)
export function moyenne(avis: { note: number }[]): string | null {
  if (!avis.length) return null;
  const m = avis.reduce((s, a) => s + a.note, 0) / avis.length;
  return (Math.round(m * 10) / 10).toLocaleString("fr-FR", { minimumFractionDigits: m % 1 ? 1 : 0, maximumFractionDigits: 1 });
}
