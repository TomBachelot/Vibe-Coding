// Message d'une demande de contact (C2) : 1 à 500 caractères, sans coordonnées (elles s'échangent après
// l'accord). La base applique les mêmes règles (migration *_contacts.sql).
import { contientCoordonnees, longueur } from "./publier";

export const MESSAGE_MAX = 500;

export function validerMessage(brut: unknown): { valeur: string; erreur?: string } {
  const valeur = (typeof brut === "string" ? brut : "")
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim();
  if (!valeur) return { valeur, erreur: "Écris un petit mot pour te présenter." };
  const n = longueur(valeur);
  if (n > MESSAGE_MAX) return { valeur, erreur: `Ton message doit faire 500 caractères au plus (${n} pour l’instant).` };
  if (contientCoordonnees(valeur)) return { valeur, erreur: "Pas de coordonnées dans le message : elles s’échangent automatiquement après l’accord." };
  return { valeur };
}
