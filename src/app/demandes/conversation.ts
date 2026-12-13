"use server";

import { validerTexteMessage, type Message } from "../../lib/message";
import { creerClientServeur } from "../../lib/supabase/serveur";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLONNES = "id, expediteur, texte, cree_le, lu";
const MESSAGE_RESEAU = "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.";

export type EnvoiMessage = { ok: true; message: Message } | { ok: false; erreur: string };

// F2 : envoyer un message. La base vérifie tout (demande acceptée, participant, 1 000 caractères, anti-flood) et
// pose elle-même l'expéditeur et la date.
export async function envoyerMessage(demande: string, brut: unknown): Promise<EnvoiMessage> {
  const { valeur, erreur } = validerTexteMessage(brut);
  if (!UUID.test(demande)) return { ok: false, erreur: "Cette conversation est introuvable." };
  if (erreur) return { ok: false, erreur };
  try {
    const supabase = await creerClientServeur();
    const { data, error } = await supabase.from("messages").insert({ demande, texte: valeur }).select(COLONNES).single();
    if (error || !data) {
      const m = error?.message ?? "";
      if (/trop de messages/i.test(m)) return { ok: false, erreur: "Tu envoies beaucoup de messages : patiente une minute." };
      if (error?.code === "42501" || /row-level security/i.test(m)) return { ok: false, erreur: "Tu ne peux pas écrire dans cette conversation." };
      if (!error?.code && /fetch|network/i.test(m)) return { ok: false, erreur: MESSAGE_RESEAU };
      return { ok: false, erreur: "Le message n’est pas parti. Réessaie dans un instant." };
    }
    return { ok: true, message: data as Message };
  } catch {
    return { ok: false, erreur: MESSAGE_RESEAU };
  }
}

// F3 : les messages de la conversation (la RLS ne renvoie rien à qui n'y participe pas), et ceux reçus sont
// marqués lus (le badge disparaît). Sert à l'ouverture, et de secours si le temps réel est coupé. Le compte est
// celui de la session vérifiée par Supabase, jamais une valeur envoyée par le navigateur.
export async function lireConversation(demande: string): Promise<Message[] | null> {
  if (!UUID.test(demande)) return null;
  try {
    const supabase = await creerClientServeur();
    const { data: session } = await supabase.auth.getClaims();
    const moi = session?.claims?.sub;
    if (typeof moi !== "string") return null;
    const { data, error } = await supabase.from("messages").select(COLONNES).eq("demande", demande).order("cree_le", { ascending: true }).limit(500);
    if (error || !data) return null;
    const messages = data as Message[];
    if (messages.some((m) => m.expediteur !== moi && !m.lu)) {
      await supabase.from("messages").update({ lu: true }).eq("demande", demande).neq("expediteur", moi).eq("lu", false);
    }
    return messages;
  } catch {
    return null;
  }
}
