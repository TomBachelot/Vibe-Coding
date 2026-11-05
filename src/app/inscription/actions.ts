"use server";

import { creerClientServeur } from "../../lib/supabase/serveur";
import { MESSAGE_CAMPUS, lireCampus } from "../../lib/campus";
import { DOMAINE_ECOLE, MESSAGE_ECOLE, validerInscription, type EtatInscription } from "../../lib/inscription";

const MESSAGE_RESEAU = "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.";
const MESSAGE_INATTENDU = "Une erreur est survenue. Réessaie dans un instant.";

// Création du compte. Les règles sont vérifiées ici, sur le serveur, avant tout appel à Supabase ; le mot de
// passe n'est jamais renvoyé à l'écran. Supabase Auth applique aussi la règle du mot de passe, et la base celles du
// prénom et de l'adresse de l'école.
export async function sInscrire(_precedent: EtatInscription, donnees: FormData): Promise<EtatInscription> {
  const { valeurs, erreurs, valide } = validerInscription({
    prenom: donnees.get("prenom"),
    email: donnees.get("email"),
    motDePasse: donnees.get("motDePasse"),
  });
  // Campus (05/11) : un des 6 campus de la liste, sinon refusé ici (la base l'ignorerait et le redemanderait)
  const campus = lireCampus(donnees.get("campus"));
  const saisie = { prenom: valeurs.prenom, email: valeurs.email, campus: campus ?? "" };
  if (!valide || !campus) return { statut: "saisie", valeurs: saisie, erreurs: { ...erreurs, ...(campus ? {} : { campus: MESSAGE_CAMPUS }) } };

  try {
    const supabase = await creerClientServeur();
    const { error } = await supabase.auth.signUp({
      email: valeurs.email,
      password: valeurs.motDePasse,
      options: { data: { prenom: valeurs.prenom, campus } },
    });
    // Adresse déjà inscrite : Supabase répond comme pour une nouvelle, et nous aussi (personne ne peut savoir qui est inscrit)
    if (!error) return { statut: "envoye", email: valeurs.email };

    // Adresse refusée par la base (crochet d'inscription réservé à l'école), si elle a échappé au formulaire
    if (error.message?.includes(`@${DOMAINE_ECOLE}`)) return { statut: "saisie", valeurs: saisie, erreurs: { email: MESSAGE_ECOLE } };

    const code = "code" in error ? error.code : undefined;
    switch (code) {
      case "email_address_not_authorized":
        return { statut: "saisie", valeurs: saisie, message: "Les inscriptions ouvrent très bientôt : cette adresse ne peut pas encore recevoir l’email de confirmation." };
      case "over_email_send_rate_limit":
      case "over_request_rate_limit":
        return { statut: "saisie", valeurs: saisie, message: "Trop d’inscriptions en ce moment : réessaie un peu plus tard." };
      case "weak_password":
        return { statut: "saisie", valeurs: saisie, erreurs: { motDePasse: "Ce mot de passe est refusé : choisis-en un autre." } };
      case "email_address_invalid":
        return { statut: "saisie", valeurs: saisie, erreurs: { email: "Cette adresse email est refusée : vérifie-la ou utilise-en une autre." } };
    }
    // Supabase injoignable : l'erreur est renvoyée avec le statut 0
    if (error.name === "AuthRetryableFetchError" || error.status === 0) return { statut: "saisie", valeurs: saisie, message: MESSAGE_RESEAU };
    return { statut: "saisie", valeurs: saisie, message: MESSAGE_INATTENDU };
  } catch {
    return { statut: "saisie", valeurs: saisie, message: MESSAGE_RESEAU };
  }
}
