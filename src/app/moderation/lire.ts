import { creerClientServeur } from "../../lib/supabase/serveur";

export type AnnonceSignalee = {
  annonce: string;
  titre: string;
  description: string;
  type: string;
  categorie: string;
  univers: string | null;
  statut: string;
  campus: string | null;
  auteur: string;
  prenom_auteur: string;
  signalements: number;
  motifs: string[];
  dernier: string | null;
};

// F6 : le compte connecté est-il modérateur ? (la base répond ; elle refuse de toute façon les autres)
export async function suisModerateur(): Promise<boolean> {
  try {
    const supabase = await creerClientServeur();
    const { data } = await supabase.rpc("suis_moderateur");
    return data === true;
  } catch {
    return false;
  }
}

// F6 : les annonces à modérer ; null si la base refuse (pas modérateur) ou ne répond pas
export async function lireAnnoncesSignalees(): Promise<AnnonceSignalee[] | null> {
  try {
    const supabase = await creerClientServeur();
    const { data, error } = await supabase.rpc("annonces_signalees");
    return error || !data ? null : (data as AnnonceSignalee[]);
  } catch {
    return null;
  }
}
