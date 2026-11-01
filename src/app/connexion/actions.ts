"use server";

import { redirect } from "next/navigation";
import { creerClientServeur } from "../../lib/supabase/serveur";
import { MESSAGE_INATTENDU, MESSAGE_RESEAU } from "../../lib/activation";
import { MESSAGE_IDENTIFIANTS, MESSAGE_NON_ACTIVE, MESSAGE_TROP_ESSAIS, cheminSuite, validerConnexion, type EtatConnexion } from "../../lib/connexion";

type ErreurAuth = { name?: string; status?: number; code?: string };

// Connexion. Les champs sont vérifiés ici avant tout appel ; le mot de passe n'est jamais renvoyé à l'écran.
// Supabase limite aussi les essais par adresse IP.
export async function seConnecter(_precedent: EtatConnexion, donnees: FormData): Promise<EtatConnexion> {
  const { valeurs, erreurs, valide } = validerConnexion({ email: donnees.get("email"), motDePasse: donnees.get("motDePasse") });
  const email = valeurs.email;
  if (!valide) return { statut: "saisie", email, erreurs };

  try {
    const supabase = await creerClientServeur();
    const { error } = await supabase.auth.signInWithPassword({ email, password: valeurs.motDePasse });
    if (error) {
      const e = error as ErreurAuth;
      // Supabase injoignable : l'erreur est renvoyée avec le statut 0
      if (e.name === "AuthRetryableFetchError" || e.status === 0) return { statut: "saisie", email, message: MESSAGE_RESEAU };
      // Réponse donnée seulement quand le mot de passe est juste : elle n'apprend rien à un inconnu
      if (e.code === "email_not_confirmed") return { statut: "saisie", email, message: MESSAGE_NON_ACTIVE, nonActive: true };
      if (e.code === "invalid_credentials") return { statut: "saisie", email, message: MESSAGE_IDENTIFIANTS };
      if (e.code === "over_request_rate_limit" || e.status === 429) return { statut: "saisie", email, message: MESSAGE_TROP_ESSAIS };
      return { statut: "saisie", email, message: MESSAGE_INATTENDU };
    }
  } catch {
    return { statut: "saisie", email, message: MESSAGE_RESEAU };
  }
  // Session ouverte : retour à la page d'origine (hors du try : la redirection de Next passe par une exception)
  redirect(cheminSuite(donnees.get("suite")));
}
