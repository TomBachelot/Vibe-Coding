"use server";

import { redirect } from "next/navigation";
import { validerMessage } from "../../../lib/demande";
import { retirerPhotosDesAnnonces } from "../../../lib/photos-serveur";
import { creerClientServeur } from "../../../lib/supabase/serveur";

export type EtatContact = { statut: "saisie"; message?: string; erreur?: string; general?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MESSAGE_RESEAU = "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.";

type ErreurBase = { code?: string; message?: string } | null;
const reseau = (e: ErreurBase) => Boolean(e && !e.code && /fetch|network/i.test(e.message ?? ""));

// C2 : demander le contact. La base vérifie tout (annonce ouverte, pas la sienne, une seule fois, message) ;
// l'appli prévient avant, avec un message clair. Puis la demande s'ouvre.
export async function demanderContact(_p: EtatContact, donnees: FormData): Promise<EtatContact> {
  const annonce = String(donnees.get("annonce") ?? "");
  const { valeur, erreur } = validerMessage(donnees.get("message"));
  if (!UUID.test(annonce)) return { statut: "saisie", message: valeur, general: "Cette annonce est introuvable." };
  if (erreur) return { statut: "saisie", message: valeur, erreur };

  let id: string;
  try {
    const supabase = await creerClientServeur();
    const { data: session } = await supabase.auth.getClaims();
    if (!session?.claims?.sub) return { statut: "saisie", message: valeur, general: "Ta session a expiré : reconnecte-toi, puis réessaie." };
    const { data, error } = await supabase.from("demandes").insert({ annonce, message: valeur }).select("id").single();
    if (error || !data) {
      const m = error?.message ?? "";
      if (error?.code === "23505") return { statut: "saisie", message: valeur, general: "Tu as déjà demandé le contact pour cette annonce." };
      if (m.includes("ta propre annonce")) return { statut: "saisie", message: valeur, general: "C’est ton annonce : tu ne peux pas te demander le contact." };
      if (m.includes("autre campus")) return { statut: "saisie", message: valeur, general: "Cette annonce est sur un autre campus : tu ne peux demander le contact que sur ton campus." };
      if (m.includes("plus ouverte")) return { statut: "saisie", message: valeur, general: "Cette annonce n’est plus ouverte." };
      if (reseau(error)) return { statut: "saisie", message: valeur, general: MESSAGE_RESEAU };
      return { statut: "saisie", message: valeur, general: "La demande n’a pas pu partir. Réessaie dans un instant." };
    }
    id = (data as { id: string }).id;
  } catch {
    return { statut: "saisie", message: valeur, general: MESSAGE_RESEAU };
  }
  redirect(`/demandes/${id}?envoyee=1`);
}

// B6 : clore (pourvue) ou rouvrir. La RLS n'autorise que l'auteur ; la base refuse une 11e annonce ouverte.
export async function basculerStatut(donnees: FormData) {
  const id = String(donnees.get("annonce") ?? "");
  const statut = donnees.get("statut") === "ouverte" ? "ouverte" : "pourvue";
  if (!UUID.test(id)) redirect("/annonces");
  let suite = `/annonces/${id}?statut=${statut}`;
  try {
    const supabase = await creerClientServeur();
    const { data, error } = await supabase.from("annonces").update({ statut }).eq("id", id).select("id");
    if (error) suite = `/annonces/${id}?erreur=${error.message.includes("en double") ? "doublon" : error.message.includes("annonces ouvertes") ? "limite" : "statut"}`;
    else if (!data?.length) suite = `/annonces/${id}`;
  } catch {
    suite = `/annonces/${id}?erreur=reseau`;
  }
  redirect(suite);
}

// B6 : supprimer son annonce (et ses demandes, en cascade). La RLS n'autorise que l'auteur. Sa photo est retirée
// du stockage d'abord (G6), qui ne le permet qu'à l'auteur.
export async function supprimerAnnonce(donnees: FormData) {
  const id = String(donnees.get("annonce") ?? "");
  if (!UUID.test(id)) redirect("/annonces");
  let suite = "/profil?annonce=supprimee";
  try {
    const supabase = await creerClientServeur();
    const { data: a } = await supabase.from("annonces").select("id").eq("id", id).maybeSingle();
    if (a) await retirerPhotosDesAnnonces(supabase, [id]);
    const { data, error } = await supabase.from("annonces").delete().eq("id", id).select("id");
    if (error || !data?.length) suite = `/annonces/${id}?erreur=suppression`;
  } catch {
    suite = `/annonces/${id}?erreur=reseau`;
  }
  redirect(suite);
}
