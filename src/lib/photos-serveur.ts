import "server-only";
import { SEAU_PHOTOS, typeDuChemin } from "./photo";

type ClientStockage = {
  storage: {
    from: (seau: string) => {
      list: (dossier: string, options?: { limit?: number; sortBy?: { column: string; order: string } }) => PromiseLike<{ data: { name: string; created_at?: string | null }[] | null; error: unknown }>;
      remove: (chemins: string[]) => PromiseLike<{ data: unknown; error: unknown }>;
    };
  };
};

// La photo d'une annonce : le fichier valide le plus récent de son dossier (G5). Le stockage ne liste que ce que
// la personne a le droit de voir (annonce visible, ou la sienne). Renvoie son chemin, ou null.
export async function photoActuelle(supabase: ClientStockage, annonce: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(SEAU_PHOTOS).list(annonce, { limit: 20, sortBy: { column: "created_at", order: "desc" } });
  if (error || !data) return null;
  const chemin = data.map((f) => `${annonce}/${f.name}`).find((c) => typeDuChemin(c));
  return chemin ?? null;
}

// Retire du stockage les photos des annonces données (G6), avant de supprimer une annonce ou un compte, ou les
// anciennes photos après un remplacement (sauf : la nouvelle) : le stockage n'efface pas les fichiers tout seul. Les règles du seau ne le permettent qu'à l'auteur (et à la
// modération). Au mieux : si le stockage ne répond pas, le fichier reste, mais plus personne ne peut le lire
// (une photo n'est lisible que si son annonce est visible).
export async function retirerPhotosDesAnnonces(supabase: ClientStockage, annonces: string[], sauf?: string) {
  for (const annonce of annonces) {
    try {
      const { data } = await supabase.storage.from(SEAU_PHOTOS).list(annonce, { limit: 100 });
      const chemins = (data ?? []).map((f) => `${annonce}/${f.name}`).filter((c) => typeDuChemin(c) && c !== sauf);
      if (chemins.length) await supabase.storage.from(SEAU_PHOTOS).remove(chemins);
    } catch {
      // le fichier restera illisible
    }
  }
}
