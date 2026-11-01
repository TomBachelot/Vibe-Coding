"use server";

import { creerClientServeur } from "../../lib/supabase/serveur";
import { validerEmail } from "../../lib/inscription";
import { MESSAGE_RESEAU, MESSAGE_TROP } from "../../lib/activation";
import { MESSAGE_LIEN_ENVOYE, type EtatDemande } from "../../lib/motdepasse";

type ErreurAuth = { name?: string; status?: number; code?: string };

// Lien « mot de passe oublié » : seulement pour une adresse de l'école, et toujours la même réponse
export async function demanderLien(_precedent: EtatDemande, donnees: FormData): Promise<EtatDemande> {
  const { email, erreur } = validerEmail(donnees.get("email"));
  if (erreur) return { statut: "saisie", email, erreur };
  try {
    const supabase = await creerClientServeur();
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) {
      const e = error as ErreurAuth;
      // Supabase injoignable : l'erreur est renvoyée avec le statut 0
      if (e.name === "AuthRetryableFetchError" || e.status === 0) return { statut: "saisie", email, message: MESSAGE_RESEAU };
      if (e.code === "over_email_send_rate_limit" || e.code === "over_request_rate_limit" || e.status === 429) return { statut: "saisie", email, message: MESSAGE_TROP };
    }
    return { statut: "envoye", message: MESSAGE_LIEN_ENVOYE };
  } catch {
    return { statut: "saisie", email, message: MESSAGE_RESEAU };
  }
}
