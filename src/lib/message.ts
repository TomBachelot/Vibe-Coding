// Message d'une conversation (F2) : 1 à 1 000 caractères, retours à la ligne permis. La base applique les mêmes
// règles (migration *_messagerie_moderation.sql). Après l'accord, les coordonnées sont permises : les deux
// personnes les voient déjà.
import { longueur } from "./publier";

export const MESSAGE_CONVERSATION_MAX = 1000;

export type Message = { id: string; expediteur: string; texte: string; cree_le: string; lu?: boolean };

export function validerTexteMessage(brut: unknown): { valeur: string; erreur?: string } {
  const valeur = (typeof brut === "string" ? brut : "")
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim();
  if (!valeur) return { valeur, erreur: "Écris ton message." };
  const n = longueur(valeur);
  if (n > MESSAGE_CONVERSATION_MAX) return { valeur, erreur: `Ton message doit faire 1 000 caractères au plus (${n} pour l’instant).` };
  return { valeur };
}

// Ajoute des messages reçus à la conversation, sans doublon, dans l'ordre d'envoi
export function fusionnerMessages(actuels: Message[], nouveaux: Message[]): Message[] {
  const parId = new Map(actuels.map((m) => [m.id, m]));
  for (const m of nouveaux) parId.set(m.id, { ...parId.get(m.id), ...m });
  return [...parId.values()].sort((a, b) => a.cree_le.localeCompare(b.cree_le) || a.id.localeCompare(b.id));
}
