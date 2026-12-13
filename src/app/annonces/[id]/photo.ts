"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { cheminPhoto, MESSAGES_PHOTO, PHOTO_MAX_OCTETS, SEAU_PHOTOS, TYPES_MIME, verifierPhoto } from "../../../lib/photo";
import { retirerPhotosDesAnnonces } from "../../../lib/photos-serveur";
import { creerClientServeur } from "../../../lib/supabase/serveur";

export type EtatPhoto = { statut: "repos" | "erreur"; message?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RESEAU = "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.";

// G5-G6 : déposer (ou remplacer) la photo de mon annonce. Le fichier est reconnu à ses octets (un faux .jpg est
// refusé), limité à 2 Mo, nettoyé de ses métadonnées (dont la position GPS), puis rangé dans le dossier de
// l'annonce sous un nom tiré au hasard. Le stockage et la base vérifient eux-mêmes que l'annonce est la mienne.
export async function deposerPhoto(_p: EtatPhoto, donnees: FormData): Promise<EtatPhoto> {
  const annonce = String(donnees.get("annonce") ?? "");
  const fichier = donnees.get("photo");
  if (!UUID.test(annonce)) return { statut: "erreur", message: "Cette annonce est introuvable." };
  if (!(fichier instanceof File) || fichier.size === 0) return { statut: "erreur", message: MESSAGES_PHOTO.vide };
  if (fichier.size > PHOTO_MAX_OCTETS) return { statut: "erreur", message: MESSAGES_PHOTO.trop };

  const verifiee = verifierPhoto(new Uint8Array(await fichier.arrayBuffer()));
  if (!verifiee.ok) return { statut: "erreur", message: verifiee.erreur };

  try {
    const supabase = await creerClientServeur();
    const { data: session } = await supabase.auth.getClaims();
    const moi = session?.claims?.sub;
    if (!moi) return { statut: "erreur", message: "Ta session a expiré : reconnecte-toi, puis réessaie." };
    const { data: a } = await supabase.from("annonces").select("auteur, statut").eq("id", annonce).maybeSingle();
    if (!a || a.auteur !== moi) return { statut: "erreur", message: "Seul l’auteur peut changer la photo de son annonce." };
    if (a.statut === "masquee") return { statut: "erreur", message: "Cette annonce est masquée en attente de modération : sa photo ne peut pas changer." };

    const chemin = cheminPhoto(annonce, randomUUID(), verifiee.format);
    const envoi = await supabase.storage.from(SEAU_PHOTOS).upload(chemin, verifiee.octets, { contentType: TYPES_MIME[verifiee.format], upsert: false, cacheControl: "3600" });
    if (envoi.error) return { statut: "erreur", message: "La photo n’a pas pu être envoyée. Réessaie dans un instant." };
    // L'ancienne photo est retirée : il ne reste que la nouvelle dans le dossier
    await retirerPhotosDesAnnonces(supabase, [annonce], chemin);
  } catch {
    return { statut: "erreur", message: RESEAU };
  }
  redirect(`/annonces/${annonce}?photo=ok`);
}

// Retirer la photo de mon annonce : tous les fichiers de son dossier (le stockage ne le permet qu'à l'auteur)
export async function retirerPhoto(donnees: FormData) {
  const annonce = String(donnees.get("annonce") ?? "");
  if (!UUID.test(annonce)) redirect("/annonces");
  let suite = `/annonces/${annonce}?photo=retiree`;
  try {
    const supabase = await creerClientServeur();
    await retirerPhotosDesAnnonces(supabase, [annonce]);
    const { data } = await supabase.storage.from(SEAU_PHOTOS).list(annonce, { limit: 1 });
    if (data?.length) suite = `/annonces/${annonce}?erreur=photo`;
  } catch {
    suite = `/annonces/${annonce}?erreur=reseau`;
  }
  redirect(suite);
}
