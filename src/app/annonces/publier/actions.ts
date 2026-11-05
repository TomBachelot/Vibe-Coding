"use server";

import { redirect } from "next/navigation";
import { creerClientServeur } from "../../../lib/supabase/serveur";
import { MESSAGE_COORDONNEES, validerAnnonce, type ChampsAnnonce, type EtatPublication } from "../../../lib/publier";

const MESSAGE_RESEAU = "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.";
const MESSAGE_INATTENDU = "Une erreur est survenue. Réessaie dans un instant.";
const MESSAGE_SESSION = "Ta session a expiré : reconnecte-toi dans un autre onglet, puis publie à nouveau.";
const MESSAGE_LIMITE = "Tu as déjà 10 annonces ouvertes : clos-en une avant d’en publier une autre.";

type ErreurBase = { code?: string; message?: string };

// Traduit un refus de la base en message pour l'élève. La base vérifie tout elle-même (B1) : ces cas n'arrivent
// que si une saisie a échappé aux règles de l'appli, ou si la session n'est plus valable.
function traduire(erreur: ErreurBase): string {
  const message = erreur.message ?? "";
  if (erreur.code === "23514" && message.includes("annonces ouvertes")) return MESSAGE_LIMITE;
  if (erreur.code === "23514" && message.includes("annonce_sans_coordonnees")) return MESSAGE_COORDONNEES;
  // Campus (05/11) : un compte sans campus ne peut pas publier (la page le lui demande avant, en principe)
  if (erreur.code === "23514" && message.includes("campus")) return "Choisis ton campus (dans Mon profil) avant de publier une annonce.";
  if (erreur.code === "42501") return MESSAGE_SESSION;
  // Supabase injoignable : la requête n'a pas eu de réponse, donc pas de code
  if (!erreur.code && /fetch|network|réseau/i.test(message)) return MESSAGE_RESEAU;
  return MESSAGE_INATTENDU;
}

// Publication (B2). Les règles sont vérifiées ici, sur le serveur, avant tout appel à Supabase. Seules les colonnes
// du formulaire partent : l'auteur (le compte connecté), le statut « ouverte » et « exemple » sont posés par la base.
export async function publierAnnonce(_precedent: EtatPublication, donnees: FormData): Promise<EtatPublication> {
  const { valeurs, erreurs, valide } = validerAnnonce({
    type: donnees.get("type"),
    categorie: donnees.get("categorie"),
    titre: donnees.get("titre"),
    description: donnees.get("description"),
  });
  if (!valide) return { statut: "saisie", valeurs, erreurs };

  let id: string;
  try {
    const supabase = await creerClientServeur();
    const { data: session, error: erreurSession } = await supabase.auth.getClaims();
    if (erreurSession && (erreurSession.name === "AuthRetryableFetchError" || erreurSession.status === 0)) return { statut: "saisie", valeurs, message: MESSAGE_RESEAU };
    if (!session?.claims?.sub) return { statut: "saisie", valeurs, message: MESSAGE_SESSION };

    const ligne: ChampsAnnonce = { type: valeurs.type, categorie: valeurs.categorie, titre: valeurs.titre, description: valeurs.description };
    const { data, error } = await supabase.from("annonces").insert(ligne).select("id").single();
    if (error || !data) return { statut: "saisie", valeurs, message: traduire(error ?? {}) };
    id = (data as { id: string }).id;
  } catch {
    return { statut: "saisie", valeurs, message: MESSAGE_RESEAU };
  }
  // Hors du try : la redirection de Next passe par une exception, qui ne doit pas être prise pour une panne
  redirect(`/annonces/${id}?publiee=1`);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// B5 : modifier son annonce. Mêmes règles que la publication ; la RLS n'autorise que l'auteur, et jamais une
// annonce masquée (décision du modérateur). Aucune ligne touchée : introuvable pour ce compte.
export async function modifierAnnonce(_precedent: EtatPublication, donnees: FormData): Promise<EtatPublication> {
  const id = String(donnees.get("annonce") ?? "");
  const { valeurs, erreurs, valide } = validerAnnonce({
    type: donnees.get("type"),
    categorie: donnees.get("categorie"),
    titre: donnees.get("titre"),
    description: donnees.get("description"),
  });
  if (!UUID.test(id)) return { statut: "saisie", valeurs, message: "Cette annonce est introuvable." };
  if (!valide) return { statut: "saisie", valeurs, erreurs };
  try {
    const supabase = await creerClientServeur();
    const ligne: ChampsAnnonce = { type: valeurs.type, categorie: valeurs.categorie, titre: valeurs.titre, description: valeurs.description };
    const { data, error } = await supabase.from("annonces").update(ligne).eq("id", id).select("id");
    if (error) return { statut: "saisie", valeurs, message: traduire(error) };
    if (!data?.length) return { statut: "saisie", valeurs, message: "Cette annonce est introuvable, ou tu ne peux pas la modifier." };
  } catch {
    return { statut: "saisie", valeurs, message: MESSAGE_RESEAU };
  }
  redirect(`/annonces/${id}?modifiee=1`);
}
