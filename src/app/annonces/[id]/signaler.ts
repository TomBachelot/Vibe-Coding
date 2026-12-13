"use server";

import { MOTIFS_SIGNALEMENT, type EtatSignalement } from "../../../lib/signalement";
import { creerClientServeur } from "../../../lib/supabase/serveur";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// F4 : signaler une annonce, une seule fois, avec un motif de la liste. La base vérifie tout elle-même (compte
// connecté, annonce ouverte et visible, pas la sienne, une seule fois) et masque l'annonce au 3e compte (F5).
export async function signalerAnnonce(_p: EtatSignalement, donnees: FormData): Promise<EtatSignalement> {
  const annonce = String(donnees.get("annonce") ?? "");
  const motif = String(donnees.get("motif") ?? "");
  if (!UUID.test(annonce)) return { statut: "erreur", message: "Cette annonce est introuvable." };
  if (!MOTIFS_SIGNALEMENT.some((m) => m.id === motif)) return { statut: "erreur", message: "Choisis un motif dans la liste." };
  try {
    const supabase = await creerClientServeur();
    const { data: session } = await supabase.auth.getClaims();
    if (!session?.claims?.sub) return { statut: "erreur", message: "Ta session a expiré : reconnecte-toi, puis réessaie." };
    const { error } = await supabase.from("signalements").insert({ annonce, motif });
    if (!error) return { statut: "envoye" };
    if (error.code === "23505") return { statut: "deja" };
    if (!error.code && /fetch|network/i.test(error.message ?? "")) return { statut: "erreur", message: "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie." };
    return { statut: "erreur", message: "Cette annonce ne peut pas être signalée (elle est peut-être close)." };
  } catch {
    return { statut: "erreur", message: "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie." };
  }
}
