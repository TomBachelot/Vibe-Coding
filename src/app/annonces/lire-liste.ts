import type { Filtres } from "../../lib/filtres";
import { creerClientServeur } from "../../lib/supabase/serveur";

export type CarteAnnonce = {
  id: string;
  type: string;
  categorie: string;
  titre: string;
  description: string;
  cree_le: string;
  // Annonce de la simulation (19/11), signalée par une pastille « Exemple »
  exemple?: boolean;
  // Univers libre d'une annonce « Autre » (26/11)
  univers?: string | null;
  profils: { prenom: string } | null;
};
export type LectureListe = { statut: "ok"; annonces: CarteAnnonce[] } | { statut: "erreur" };

export const LIMITE_LISTE = 60;
// Colonnes affichées sur les cartes, et le prénom de l'auteur (profil public) : jamais une coordonnée
export const COLONNES_LISTE = "id, type, categorie, univers, titre, description, cree_le, exemple, profils(prenom)";

// Les annonces ouvertes, les plus récentes d'abord (B3), filtrées par type et catégorie (B4). Le filtre
// « ouverte » est explicite : l'auteur, qui voit aussi ses annonces pourvues (RLS), ne les retrouve pas ici.
export async function lireAnnonces(filtres: Filtres): Promise<LectureListe> {
  try {
    const supabase = await creerClientServeur();
    let requete = supabase.from("annonces").select(COLONNES_LISTE).eq("statut", "ouverte");
    // Campus (05/11) : la base ne montre à un compte que son campus ; le visiteur choisit le sien
    if (filtres.campus) requete = requete.eq("campus", filtres.campus);
    if (filtres.type) requete = requete.eq("type", filtres.type);
    if (filtres.categorie) requete = requete.eq("categorie", filtres.categorie);
    if (filtres.univers) requete = requete.eq("univers", filtres.univers);
    const { data, error } = await requete.order("cree_le", { ascending: false }).limit(LIMITE_LISTE);
    if (error || !data) return { statut: "erreur" };
    return { statut: "ok", annonces: data as unknown as CarteAnnonce[] };
  } catch {
    return { statut: "erreur" };
  }
}

// Univers libres (26/11) des annonces ouvertes d'un campus, les plus utilisés d'abord, pour les filtres (fonction
// univers_libres de la base, soumise à la RLS : un compte ne compte que son campus ; un visiteur donne le campus
// qu'il regarde). En cas de panne : aucun, la liste reste.
export async function lireUniversLibres(campus?: string | null): Promise<string[]> {
  try {
    const supabase = await creerClientServeur();
    const { data, error } = await supabase.rpc("univers_libres", campus ? { campus_vu: campus } : {});
    if (error || !Array.isArray(data)) return [];
    return (data as { univers: string }[]).map((l) => l.univers).filter(Boolean);
  } catch {
    return [];
  }
}
