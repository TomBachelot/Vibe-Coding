// Listes fermées et limites des annonces, partagées par les écrans (B2 à B6). La base applique les mêmes règles
// (migration *_annonces.sql) : un test vérifie que les deux restent identiques.

export const TYPES_ANNONCE = [
  { id: "propose", libelle: "Je propose" },
  { id: "cherche", libelle: "Je cherche" },
] as const;

// Catégories de la fiche : identifiant ASCII (base, adresses des filtres) et libellé affiché
export const CATEGORIES = [
  { id: "photo", libelle: "Photo" },
  { id: "video", libelle: "Vidéo" },
  { id: "dev", libelle: "Dev" },
  { id: "community-management", libelle: "Community management" },
  { id: "logement-coloc", libelle: "Logement/coloc" },
  { id: "covoiturage", libelle: "Covoiturage" },
  { id: "autre", libelle: "Autre" },
] as const;

// « masquee » est posée par la modération seule (lot F)
export const STATUTS_ANNONCE = ["ouverte", "pourvue", "masquee"] as const;

export type TypeAnnonce = (typeof TYPES_ANNONCE)[number]["id"];
export type Categorie = (typeof CATEGORIES)[number]["id"];

// Ce que recouvre chaque univers, en quelques mots (Publier, accueil complet)
export const DESCRIPTIONS_UNIVERS: Record<Categorie, string> = {
  photo: "Shootings, soirées, portraits",
  video: "Montage, tournage, réels",
  dev: "Sites, applis, code",
  "community-management": "Réseaux, posts, stories",
  "logement-coloc": "Chambre, coloc, sous-location",
  covoiturage: "Trajets partagés",
  autre: "Tout le reste",
};
export type StatutAnnonce = (typeof STATUTS_ANNONCE)[number];

// Longueurs en caractères (un accent ou un emoji compte pour un)
export const TITRE_MIN = 5;
export const TITRE_MAX = 80;
export const DESCRIPTION_MIN = 20;
export const DESCRIPTION_MAX = 1000;
export const ANNONCES_OUVERTES_MAX = 10;
