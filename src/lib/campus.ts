// Les 6 campus communs ESP · ESD en France (05/11). Même liste fermée que la base (migration *_campus.sql) :
// identifiant ASCII (base, adresses) et nom affiché. Chacun choisit son campus à l'inscription et ne voit que les
// annonces de son campus ; un visiteur choisit le campus à regarder.
export const CAMPUS = [
  { id: "paris", libelle: "Paris" },
  { id: "lyon", libelle: "Lyon" },
  { id: "bordeaux", libelle: "Bordeaux" },
  { id: "toulouse", libelle: "Toulouse" },
  { id: "nantes", libelle: "Nantes" },
  { id: "lille", libelle: "Lille" },
] as const;

export type Campus = (typeof CAMPUS)[number]["id"];

export const MESSAGE_CAMPUS = "Choisis ton campus.";

// Une valeur reçue (formulaire, adresse) n'est gardée que si elle est dans la liste
export function lireCampus(valeur: unknown): Campus | null {
  return (CAMPUS.find((c) => c.id === valeur)?.id ?? null) as Campus | null;
}

export function libelleCampus(id: string | null | undefined): string {
  return CAMPUS.find((c) => c.id === id)?.libelle ?? "";
}
