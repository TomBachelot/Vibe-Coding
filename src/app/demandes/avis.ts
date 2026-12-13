"use server";

import { validerAvis, type EtatAvis } from "../../lib/avis";
import { creerClientServeur } from "../../lib/supabase/serveur";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// H1 : laisser un avis sur l'autre personne d'une demande acceptée. La base vérifie tout (acceptée, participant,
// une seule fois, note, commentaire sans coordonnée) et pose elle-même la personne notée.
export async function laisserAvis(_p: EtatAvis, donnees: FormData): Promise<EtatAvis> {
  const demande = String(donnees.get("demande") ?? "");
  const { note, commentaire, erreur } = validerAvis(donnees.get("note"), donnees.get("commentaire"));
  const saisie = { note: note || undefined, commentaire: commentaire ?? "" };
  if (!UUID.test(demande)) return { statut: "saisie", ...saisie, erreur: "Cette demande est introuvable." };
  if (erreur) return { statut: "saisie", ...saisie, erreur };
  try {
    const supabase = await creerClientServeur();
    const { error } = await supabase.from("avis").insert({ demande, note, commentaire });
    if (!error) return { statut: "publie", note, commentaire: commentaire ?? "" };
    if (error.code === "23505") return { statut: "publie", note, commentaire: commentaire ?? "" };
    return { statut: "saisie", ...saisie, erreur: "Ton avis n’a pas pu être publié : la demande doit être acceptée, et on ne note qu’une fois." };
  } catch {
    return { statut: "saisie", ...saisie, erreur: "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie." };
  }
}
