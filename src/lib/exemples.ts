// Lot I (I1) : jamais de contenu d'exemple sans l'étiquette « Exemple ». Les demandes simulées du 19/11 portent sur
// des annonces marquées « exemple » : on demande lesquelles, parmi celles affichées (la RLS ne montre que les
// annonces ouvertes et les miennes). En cas de panne, aucune (l'étiquette manque, rien d'autre ne change).
type Lecture = {
  select: (colonnes: "id") => { in: (colonne: "id", valeurs: string[]) => { eq: (colonne: "exemple", valeur: true) => PromiseLike<{ data: { id: string }[] | null; error: unknown }> } };
};

export async function annoncesExemple(supabase: { from: (table: "annonces") => unknown }, ids: string[]): Promise<Set<string>> {
  const uniques = [...new Set(ids)].slice(0, 200);
  if (!uniques.length) return new Set();
  try {
    const { data, error } = await (supabase.from("annonces") as Lecture).select("id").in("id", uniques).eq("exemple", true);
    return error || !data ? new Set() : new Set(data.map((l) => l.id));
  } catch {
    return new Set();
  }
}
