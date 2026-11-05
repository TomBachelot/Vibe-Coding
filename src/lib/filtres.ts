// Filtres de la liste des annonces (B4), lus dans l'adresse : ils marchent sans JavaScript, se partagent et
// survivent au rechargement. Seules les valeurs des listes fermées sont gardées ; tout le reste est ignoré.
import { CATEGORIES, TYPES_ANNONCE, type Categorie, type TypeAnnonce } from "./annonces";
import type { Campus } from "./campus";

// campus : seulement pour un visiteur, qui choisit le campus à regarder (un compte voit toujours le sien)
export type Filtres = { type: TypeAnnonce | null; categorie: Categorie | null; campus?: Campus | null };
type Recherche = Record<string, string | string[] | undefined>;

export function lireFiltres(recherche: Recherche): Filtres {
  const type = typeof recherche.type === "string" ? recherche.type : "";
  const categorie = typeof recherche.categorie === "string" ? recherche.categorie : "";
  return {
    type: (TYPES_ANNONCE.find((t) => t.id === type)?.id ?? null) as TypeAnnonce | null,
    categorie: (CATEGORIES.find((c) => c.id === categorie)?.id ?? null) as Categorie | null,
  };
}

export function adresseFiltres({ type, categorie, campus }: Filtres): string {
  const p = new URLSearchParams();
  if (campus) p.set("campus", campus);
  if (type) p.set("type", type);
  if (categorie) p.set("categorie", categorie);
  const q = p.toString();
  return q ? `/annonces?${q}` : "/annonces";
}
