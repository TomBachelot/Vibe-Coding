// Filtres de la liste des annonces (B4), lus dans l'adresse : ils marchent sans JavaScript, se partagent et
// survivent au rechargement. Seules les valeurs des listes fermées sont gardées ; tout le reste est ignoré.
import { CATEGORIES, MOTIF_UNIVERS, TYPES_ANNONCE, UNIVERS_MAX, UNIVERS_MIN, miseEnFormeUnivers, type Categorie, type TypeAnnonce } from "./annonces";
import type { Campus } from "./campus";

// campus : seulement pour un visiteur, qui choisit le campus à regarder (un compte voit toujours le sien)
// univers : un univers libre (26/11), sous « Autre » ; gardé seulement s'il respecte les règles des univers
export type Filtres = { type: TypeAnnonce | null; categorie: Categorie | null; campus?: Campus | null; univers?: string | null };
type Recherche = Record<string, string | string[] | undefined>;

export function lireFiltres(recherche: Recherche): Filtres {
  const type = typeof recherche.type === "string" ? recherche.type : "";
  const categorie = typeof recherche.categorie === "string" ? recherche.categorie : "";
  const brut = miseEnFormeUnivers(typeof recherche.univers === "string" ? recherche.univers : "");
  const n = [...brut].length;
  const univers = brut && n >= UNIVERS_MIN && n <= UNIVERS_MAX && MOTIF_UNIVERS.test(brut) ? brut : null;
  const cat = (CATEGORIES.find((c) => c.id === categorie)?.id ?? null) as Categorie | null;
  return {
    type: (TYPES_ANNONCE.find((t) => t.id === type)?.id ?? null) as TypeAnnonce | null,
    // Un univers libre est toujours sous « Autre »
    categorie: univers ? "autre" : cat,
    ...(univers ? { univers } : {}),
  };
}

export function adresseFiltres({ type, categorie, campus, univers }: Filtres): string {
  const p = new URLSearchParams();
  if (campus) p.set("campus", campus);
  if (type) p.set("type", type);
  if (univers) p.set("univers", univers);
  else if (categorie) p.set("categorie", categorie);
  const q = p.toString();
  return q ? `/annonces?${q}` : "/annonces";
}
