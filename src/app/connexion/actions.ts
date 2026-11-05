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

  let sansCampus = false;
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
    sansCampus = await campusManquant(supabase);
  } catch {
    return { statut: "saisie", email, message: MESSAGE_RESEAU };
  }
  // Session ouverte : retour à la page d'origine (hors du try : la redirection de Next passe par une exception).
  // Compte créé avant le choix du campus (05/11) : le campus est demandé d'abord, puis retour à la page d'origine.
  const suite = cheminSuite(donnees.get("suite"));
  if (sansCampus) redirect(`/campus?suite=${encodeURIComponent(suite)}`);
  redirect(suite);
}

// Le compte n'a pas encore de campus ? En cas de doute (base injoignable), on ne bloque pas la connexion : les
// pages qui en ont besoin le demanderont.
async function campusManquant(supabase: Awaited<ReturnType<typeof creerClientServeur>>): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("mon_campus");
    return !error && data === null;
  } catch {
    return false;
  }
}
