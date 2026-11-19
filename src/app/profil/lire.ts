import { creerClientServeur } from "../../lib/supabase/serveur";

export type MonProfil = {
  email: string;
  telephone: string | null;
  suggestions: boolean;
  campus: string | null;
  // Profil public (lot D) : ce que je sais faire, lisible par tous
  competences: string[];
  annonces: { id: string; titre: string; statut: string; categorie: string; type: string; cree_le: string; exemple?: boolean }[];
};

// Mon profil : mes coordonnées, mes préférences et mes annonces (tous statuts), lus avec mes droits (RLS)
export async function lireMonProfil(moi: string): Promise<MonProfil | null> {
  try {
    const supabase = await creerClientServeur();
    const [c, p, a, pub] = await Promise.all([
      supabase.from("coordonnees").select("email, telephone").eq("id", moi).maybeSingle(),
      supabase.from("preferences").select("suggestions, campus").eq("id", moi).maybeSingle(),
      supabase.from("annonces").select("id, titre, statut, categorie, type, cree_le, exemple").eq("auteur", moi).order("cree_le", { ascending: false }),
      supabase.from("profils").select("competences").eq("id", moi).maybeSingle(),
    ]);
    if (c.error || a.error) return null;
    return {
      email: (c.data as { email: string } | null)?.email ?? "",
      telephone: (c.data as { telephone: string | null } | null)?.telephone ?? null,
      suggestions: (p.data as { suggestions: boolean } | null)?.suggestions ?? true,
      campus: (p.data as { campus?: string | null } | null)?.campus ?? null,
      competences: (pub?.data as { competences?: string[] } | null)?.competences ?? [],
      annonces: (a.data ?? []) as MonProfil["annonces"],
    };
  } catch {
    return null;
  }
}
