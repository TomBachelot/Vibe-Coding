// IA de rédaction (D4, D5) : ce que l'écran « Publier » et le serveur partagent. Les règles de l'annonce restent
// celles de src/lib/publier.ts (validerAnnonce), revérifiées sur le serveur et dans la base.
import type { ChampsAnnonce } from "./publier";

export const TEXTE_VRAC_MIN = 10;
export const TEXTE_VRAC_MAX = 1000;
export const LIMITE_REDACTIONS = 20;

export type EtatRedaction =
  | { ok: true; valeurs: ChampsAnnonce; incomplet: boolean; reste: number | null }
  | { ok: false; message: string; reste?: number | null };

export const MESSAGES_REDACTION = {
  court: `Écris au moins quelques mots (${TEXTE_VRAC_MIN} caractères) pour que l’IA comprenne ton annonce.`,
  long: "1 000 caractères au plus : raccourcis ton texte.",
  connexion: "Ta session a expiré : reconnecte-toi pour utiliser l’IA.",
  indisponible: "La rédaction par l’IA n’est pas encore disponible : remplis ton annonce toi-même, étape par étape.",
  limite: `Tu as utilisé tes ${LIMITE_REDACTIONS} rédactions par l’IA aujourd’hui : reviens demain, ou remplis ton annonce toi-même.`,
  delai: "L’IA a mis plus de 20 secondes à répondre : remplis ton annonce toi-même, ou réessaie plus tard.",
  panne: "L’IA ne répond pas pour le moment : remplis ton annonce toi-même, étape par étape.",
  reseau: "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.",
} as const;
