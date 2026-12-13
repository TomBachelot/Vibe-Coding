import { photoActuelle } from "../../../lib/photos-serveur";
import { creerClientServeur } from "../../../lib/supabase/serveur";

export type Annonce = {
  id: string;
  type: string;
  categorie: string;
  titre: string;
  description: string;
  statut: string;
  cree_le: string;
  auteur: string;
  // Campus (05/11) : celui de l'auteur, posé par la base
  campus?: string | null;
  // Annonce de la simulation (19/11), signalée par une pastille « Exemple »
  exemple?: boolean;
  // Univers libre d'une annonce « Autre » (26/11)
  univers?: string | null;
  profils: { prenom: string } | null;
};
export type Lecture = { statut: "ok"; annonce: Annonce } | { statut: "introuvable" } | { statut: "erreur" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Seules les colonnes affichées, l'identifiant de l'auteur (pour lui montrer ses actions) et son prénom (profil
// public) : jamais une coordonnée
const COLONNES = "id, type, categorie, univers, titre, description, statut, cree_le, auteur, campus, exemple, profils(prenom)";

// Lit une annonce telle que la RLS la montre au visiteur : ouverte pour tous, ou à son auteur dans tous les cas.
// Rien de lisible (absente, supprimée, ou réservée à un autre) : « introuvable », sans dire pourquoi.
export async function lireAnnonce(id: string): Promise<Lecture> {
  if (!UUID.test(id)) return { statut: "introuvable" };
  try {
    const supabase = await creerClientServeur();
    const { data, error } = await supabase.from("annonces").select(COLONNES).eq("id", id).maybeSingle();
    if (error) return { statut: "erreur" };
    if (!data) return { statut: "introuvable" };
    return { statut: "ok", annonce: data as unknown as Annonce };
  } catch {
    return { statut: "erreur" };
  }
}

export type MaDemande = { id: string; statut: string } | null;

// La demande que j'ai envoyée pour cette annonce, s'il y en a une (C2 : pas deux fois, pas après un refus)
export async function lireMaDemande(annonce: string, moi: string): Promise<MaDemande> {
  try {
    const supabase = await creerClientServeur();
    const { data } = await supabase.from("demandes").select("id, statut").eq("annonce", annonce).eq("demandeur", moi).maybeSingle();
    return (data as MaDemande) ?? null;
  } catch {
    return null;
  }
}

// F4 : ai-je déjà signalé cette annonce ? (chacun ne lit que ses propres signalements)
export async function lireMonSignalement(annonce: string): Promise<boolean> {
  try {
    const supabase = await creerClientServeur();
    const { data } = await supabase.from("signalements").select("id").eq("annonce", annonce).maybeSingle();
    return Boolean(data);
  } catch {
    return false;
  }
}

// G4 : suis-je invité sur cette annonce ? L'ouvrir marque l'invitation vue (le badge s'éteint). Chacun ne lit que
// les invitations qu'il a envoyées ou reçues. Renvoie « nouvelle » si elle vient d'être vue, « vue » sinon.
export async function ouvrirMonInvitation(annonce: string, moi: string): Promise<false | "vue" | "nouvelle"> {
  try {
    const supabase = await creerClientServeur();
    const { data } = await supabase.from("invitations").select("id, vue").eq("annonce", annonce).eq("invite", moi).maybeSingle();
    if (!data) return false;
    if (data.vue) return "vue";
    await supabase.from("invitations").update({ vue: true }).eq("id", data.id);
    return "nouvelle";
  } catch {
    return false;
  }
}

// G5 : le nom de la photo de l'annonce (le fichier le plus récent de son dossier), si la personne peut la voir
export async function lirePhoto(annonce: string): Promise<string | null> {
  try {
    return await photoActuelle(await creerClientServeur(), annonce);
  } catch {
    return null;
  }
}
