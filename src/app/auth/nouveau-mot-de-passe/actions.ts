"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { creerClientServeur } from "../../../lib/supabase/serveur";
import { MESSAGE_INATTENDU, MESSAGE_RESEAU, MESSAGE_TROP, jetonValide } from "../../../lib/activation";
import { MESSAGE_MEME_MOT_DE_PASSE, erreurNouveauMotDePasse, type EtatNouveau } from "../../../lib/motdepasse";

type ErreurAuth = { name?: string; status?: number; code?: string };

const estCoupure = (e: ErreurAuth) => e.name === "AuthRetryableFetchError" || e.status === 0;
// Lien expiré, déjà utilisé ou modifié
const LIEN_PERIME = new Set(["otp_expired", "validation_failed", "bad_jwt", "flow_state_expired", "flow_state_not_found"]);
// Marque posée après le premier passage du lien : si Supabase refuse le mot de passe (identique à l'ancien), le
// lien a déjà servi ; la marque et la session qu'il a ouverte permettent de réessayer sans redemander d'email.
// Réservée au serveur (httpOnly), limitée à cette page et à 15 minutes, et liée à ce lien précis.
const MARQUE = "trokeo-recuperation";
const OPTIONS_MARQUE = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/auth/nouveau-mot-de-passe", maxAge: 900 };

// Clic sur « Enregistrer » : le mot de passe est vérifié d'abord (le lien reste valable s'il est refusé), puis
// Supabase vérifie le lien, ce qui ouvre une session ; le mot de passe est changé, toutes les sessions sont
// fermées (celle du lien comprise), et l'on revient à la connexion pour entrer le nouveau mot de passe.
export async function changerMotDePasse(_precedent: EtatNouveau, donnees: FormData): Promise<EtatNouveau> {
  const jeton = donnees.get("token_hash");
  if (!jetonValide(jeton)) return { statut: "expire" };
  const motDePasse = String(donnees.get("motDePasse") ?? "");
  const erreur = erreurNouveauMotDePasse(motDePasse);
  if (erreur) return { statut: "saisie", erreur };

  try {
    const supabase = await creerClientServeur();
    const reserve = await cookies();
    const { error: erreurLien } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: jeton });
    if (erreurLien) {
      const e = erreurLien as ErreurAuth;
      if (estCoupure(e)) return { statut: "saisie", message: MESSAGE_RESEAU };
      if (!((e.code && LIEN_PERIME.has(e.code)) || e.status === 401 || e.status === 403)) return { statut: "saisie", message: MESSAGE_INATTENDU };
      // Lien déjà utilisé : on continue seulement avec la marque de ce lien et la session qu'il a ouverte
      if (reserve.get(MARQUE)?.value !== jeton) return { statut: "expire" };
      const { data } = await supabase.auth.getClaims();
      if (!data?.claims?.sub) return { statut: "expire" };
    } else {
      reserve.set(MARQUE, jeton, OPTIONS_MARQUE);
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

    // Toutes les sessions sont fermées : si quelqu'un d'autre utilisait le compte, il en sort, et l'on se
    // reconnecte avec le nouveau mot de passe (preuve qu'il marche)
    try {
      await supabase.auth.signOut({ scope: "global" });
    } catch {
      // Le mot de passe est changé quand même : les autres sessions expireront d'elles-mêmes
    }
    reserve.delete({ name: MARQUE, path: OPTIONS_MARQUE.path });
  } catch {
    return { statut: "saisie", message: MESSAGE_RESEAU };
  }
  // Hors du try : la redirection de Next passe par une exception
  redirect("/connexion?mot-de-passe=change");
}
