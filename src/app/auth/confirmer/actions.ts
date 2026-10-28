"use server";

import { creerClientServeur } from "../../../lib/supabase/serveur";
import { validerEmail } from "../../../lib/inscription";
import {
  MESSAGE_INATTENDU,
  MESSAGE_RENVOI,
  MESSAGE_RESEAU,
  MESSAGE_TROP,
  jetonValide,
  type EtatActivation,
  type EtatRenvoi,
} from "../../../lib/activation";

type ErreurAuth = { name?: string; status?: number; code?: string };

// Supabase injoignable : l'erreur est renvoyée avec le statut 0
const estCoupure = (e: ErreurAuth) => e.name === "AuthRetryableFetchError" || e.status === 0;
// Lien expiré, déjà utilisé ou modifié
const LIEN_PERIME = new Set(["otp_expired", "validation_failed", "bad_jwt", "flow_state_expired", "flow_state_not_found"]);

// Clic sur « Activer mon compte » : Supabase vérifie le jeton du lien et active le compte
export async function activerCompte(_precedent: EtatActivation, donnees: FormData): Promise<EtatActivation> {
  const jeton = donnees.get("token_hash");
  if (!jetonValide(jeton)) return { statut: "expire" };
  try {
    const supabase = await creerClientServeur();
    const { error } = await supabase.auth.verifyOtp({ type: "email", token_hash: jeton });
    if (!error) return { statut: "active" };
    const erreur = error as ErreurAuth;
    if (estCoupure(erreur)) return { statut: "attente", message: MESSAGE_RESEAU };
    if ((erreur.code && LIEN_PERIME.has(erreur.code)) || erreur.status === 401 || erreur.status === 403) return { statut: "expire" };
    return { statut: "attente", message: MESSAGE_INATTENDU };
  } catch {
    return { statut: "attente", message: MESSAGE_RESEAU };
  }
}

// Nouvel email d'activation : seulement pour une adresse de l'école, et toujours la même réponse
export async function renvoyerEmail(_precedent: EtatRenvoi, donnees: FormData): Promise<EtatRenvoi> {
  const { email, erreur } = validerEmail(donnees.get("email"));
  if (erreur) return { statut: "saisie", email, erreur };
  try {
    const supabase = await creerClientServeur();
    const { error } = await supabase.auth.resend({ type: "signup", email });
    if (error) {
      const e = error as ErreurAuth;
      if (estCoupure(e)) return { statut: "saisie", email, message: MESSAGE_RESEAU };
      if (e.code === "over_email_send_rate_limit" || e.code === "over_request_rate_limit") return { statut: "saisie", email, message: MESSAGE_TROP };
    }
    return { statut: "envoye", message: MESSAGE_RENVOI };
  } catch {
    return { statut: "saisie", email, message: MESSAGE_RESEAU };
  }
}
