"use server";

import { creerClientServeur } from "../../../lib/supabase/serveur";
import { MESSAGE_INATTENDU, MESSAGE_RESEAU, MESSAGE_TROP, jetonValide } from "../../../lib/activation";
import { MESSAGE_MEME_MOT_DE_PASSE, erreurNouveauMotDePasse, type EtatNouveau } from "../../../lib/motdepasse";

type ErreurAuth = { name?: string; status?: number; code?: string };
type Claims = { sub?: string; amr?: { method?: string; timestamp?: number }[] };

const estCoupure = (e: ErreurAuth) => e.name === "AuthRetryableFetchError" || e.status === 0;
// Lien expiré, déjà utilisé ou modifié
const LIEN_PERIME = new Set(["otp_expired", "validation_failed", "bad_jwt", "flow_state_expired", "flow_state_not_found"]);
// Une session ouverte par le lien depuis moins d'une heure suffit pour réessayer (lien déjà utilisé)
const DUREE_SESSION_RECUPERATION = 3600;

// Clic sur « Enregistrer » : le mot de passe est vérifié d'abord (le lien reste valable s'il est refusé), puis
// Supabase vérifie le lien, ce qui ouvre une session ; le mot de passe est changé, et les autres sessions fermées.
export async function changerMotDePasse(_precedent: EtatNouveau, donnees: FormData): Promise<EtatNouveau> {
  const jeton = donnees.get("token_hash");
  if (!jetonValide(jeton)) return { statut: "expire" };
  const motDePasse = String(donnees.get("motDePasse") ?? "");
  const erreur = erreurNouveauMotDePasse(motDePasse);
  if (erreur) return { statut: "saisie", erreur };

  try {
    const supabase = await creerClientServeur();
    const { error: erreurLien } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: jeton });
    if (erreurLien) {
      const e = erreurLien as ErreurAuth;
      if (estCoupure(e)) return { statut: "saisie", message: MESSAGE_RESEAU };
      if (!((e.code && LIEN_PERIME.has(e.code)) || e.status === 401 || e.status === 403)) return { statut: "saisie", message: MESSAGE_INATTENDU };
      // Lien déjà utilisé : on continue seulement si la session vient de ce lien (ancien mot de passe refusé avant)
      const { data } = await supabase.auth.getClaims();
      const claims = data?.claims as Claims | undefined;
      const maintenant = Math.floor(Date.now() / 1000);
      const recuperation = claims?.amr?.some((a) => a.method === "recovery" && (a.timestamp ?? 0) > maintenant - DUREE_SESSION_RECUPERATION);
      if (!recuperation) return { statut: "expire" };
    }

    const { error } = await supabase.auth.updateUser({ password: motDePasse });
    if (error) {
      const e = error as ErreurAuth;
      if (estCoupure(e)) return { statut: "saisie", message: MESSAGE_RESEAU };
      if (e.code === "same_password") return { statut: "saisie", erreur: MESSAGE_MEME_MOT_DE_PASSE };
      if (e.code === "weak_password") return { statut: "saisie", erreur: "Ce mot de passe est refusé : choisis-en un autre." };
      if (e.code === "over_request_rate_limit" || e.status === 429) return { statut: "saisie", message: MESSAGE_TROP };
      return { statut: "saisie", message: MESSAGE_INATTENDU };
    }

    // Si quelqu'un d'autre utilisait le compte, il en sort ; cette session-ci reste ouverte
    try {
      await supabase.auth.signOut({ scope: "others" });
    } catch {
      // Le mot de passe est changé quand même : les autres sessions expireront d'elles-mêmes
    }
    return { statut: "change" };
  } catch {
    return { statut: "saisie", message: MESSAGE_RESEAU };
  }
}
