import { creerClientServeur } from "./supabase/serveur";
import { lireCampus, type Campus } from "./campus";

// Campus du compte connecté, lu dans la base (fonction mon_campus, qui ne renvoie que le sien).
// « aucun » : compte créé avant le choix du campus, à qui l'appli le demande ; « erreur » : base injoignable.
export type LectureCampus = { statut: "ok"; campus: Campus } | { statut: "aucun" } | { statut: "erreur" };

export async function lireMonCampus(): Promise<LectureCampus> {
  try {
    const supabase = await creerClientServeur();
    const { data, error } = await supabase.rpc("mon_campus");
    if (error) return { statut: "erreur" };
    const campus = lireCampus(data);
    return campus ? { statut: "ok", campus } : { statut: "aucun" };
  } catch {
    return { statut: "erreur" };
  }
}
