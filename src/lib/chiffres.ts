import { creerClientServeur } from "./supabase/serveur";

// Chiffres de l'accueil complet (12/11, ton choix) : affichés seulement à partir de 20, pour ne jamais montrer un
// site qui paraît vide. Comptés avec les droits du visiteur ou du compte (RLS) : un compte voit les annonces de son
// campus, un visiteur celles des 6 campus ; les profils publics sont lisibles par tous (aucune coordonnée).
export const SEUIL_CHIFFRES = 20;

export type Chiffre = { valeur: number; libelle: string };

export function chiffresAffiches(annonces: number | null, etudiants: number | null, campusDuCompte: boolean): Chiffre[] {
  const vivants: Chiffre[] = [];
  if (annonces !== null && annonces >= SEUIL_CHIFFRES) vivants.push({ valeur: annonces, libelle: campusDuCompte ? "annonces ouvertes sur ton campus" : "annonces ouvertes en ce moment" });
  if (etudiants !== null && etudiants >= SEUIL_CHIFFRES) vivants.push({ valeur: etudiants, libelle: "étudiants inscrits" });
  // Sous le seuil : ce qui est toujours vrai
  const fixes: Chiffre[] = [
    { valeur: 6, libelle: "campus ESP" },
    { valeur: 7, libelle: "univers de base, et sans limite" },
    { valeur: 3, libelle: "étapes, pas une de plus" },
  ];
  return [...vivants, ...fixes].slice(0, 3);
}

export async function lireChiffres(campusDuCompte: boolean): Promise<Chiffre[]> {
  try {
    const supabase = await creerClientServeur();
    const [a, p] = await Promise.all([
      supabase.from("annonces").select("id", { count: "exact", head: true }).eq("statut", "ouverte"),
      supabase.from("profils").select("id", { count: "exact", head: true }),
    ]);
    return chiffresAffiches(a.error ? null : (a.count ?? null), p.error ? null : (p.count ?? null), campusDuCompte);
  } catch {
    return chiffresAffiches(null, null, campusDuCompte);
  }
}
