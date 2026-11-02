// Filtres de la liste des annonces (B4), lus dans l'adresse : ils marchent sans JavaScript, se partagent et
// survivent au rechargement. Seules les valeurs des listes fermées sont gardées ; tout le reste est ignoré.
import { CATEGORIES, TYPES_ANNONCE, type Categorie, type TypeAnnonce } from "./annonces";

export type Filtres = { type: TypeAnnonce | null; categorie: Categorie | null };
type Recherche = Record<string, string | string[] | undefined>;

export function lireFiltres(recherche: Recherche): Filtres {
  const type = typeof recherche.type === "string" ? recherche.type : "";
  const categorie = typeof recherche.categorie === "string" ? recherche.categorie : "";
  return {
    type: (TYPES_ANNONCE.find((t) => t.id === type)?.id ?? null) as TypeAnnonce | null,
    categorie: (CATEGORIES.find((c) => c.id === categorie)?.id ?? null) as Categorie | null,
  };
}

export function adresseFiltres({ type, categorie }: Filtres): string {
  const p = new URLSearchParams();
  if (type) p.set("type", type);
  if (categorie) p.set("categorie", categorie);
  const q = p.toString();
  return q ? `/annonces?${q}` : "/annonces";
}
