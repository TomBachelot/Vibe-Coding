// Listes fermées et limites des annonces, partagées par les écrans (B2 à B6). La base applique les mêmes règles
// (migration *_annonces.sql) : un test vérifie que les deux restent identiques.

// Libellés (12/12, ton choix) : « Talent » (quelqu'un propose ce qu'il sait faire) ou « Besoin » (quelqu'un cherche
// de l'aide) sur une annonce, « Talents » et « Besoins » dans les filtres. Les identifiants de la base ne changent pas.
export const TYPES_ANNONCE = [
  { id: "propose", libelle: "Talent", pluriel: "Talents", aide: "Je propose ce que je sais faire" },
  { id: "cherche", libelle: "Besoin", pluriel: "Besoins", aide: "Je cherche de l’aide" },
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

// Univers libres (26/11) : une annonce « Autre » peut porter son propre univers (« Musique », « Cuisine »…). Mêmes
// règles que la base (migration *_univers_libres.sql) : 2 à 24 caractères, lettres, chiffres, espaces et tirets,
// remis en forme ; un nom d'univers de base devient cette catégorie (pas de doublon « Photo »).
export const UNIVERS_MIN = 2;
export const UNIVERS_MAX = 24;
const LETTRE = "A-Za-z0-9À-ÖØ-öø-ÿŒœ";
export const MOTIF_UNIVERS = new RegExp(`^[${LETTRE}]([${LETTRE} -]*[${LETTRE}])?$`);

const UNIVERS_DE_BASE: Record<string, Categorie> = {
  photo: "photo",
  video: "video",
  dev: "dev",
  covoiturage: "covoiturage",
  covoit: "covoiturage",
  autre: "autre",
  "community management": "community-management",
  "community-management": "community-management",
  logement: "logement-coloc",
  coloc: "logement-coloc",
  "logement-coloc": "logement-coloc",
  "logement coloc": "logement-coloc",
  colocation: "logement-coloc",
};

// Espaces au bord et en double retirés, première lettre en capitale, le reste en minuscules
export function miseEnFormeUnivers(brut: string): string {
  const t = brut.normalize("NFC").replace(/\s+/g, " ").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : "";
}

// L'univers de base que désigne ce nom, s'il y en a un
export function universDeBase(nom: string): Categorie | null {
  const cle = nom.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return UNIVERS_DE_BASE[cle] ?? null;
}

// Nom affiché d'un univers : l'univers libre s'il y en a un, sinon le libellé de la catégorie
export function nomUnivers(categorie: string, univers?: string | null): string {
  return univers || (CATEGORIES.find((c) => c.id === categorie)?.libelle ?? "Autre");
}

// Longueurs en caractères (un accent ou un emoji compte pour un)
export const TITRE_MIN = 5;
export const TITRE_MAX = 80;
export const DESCRIPTION_MIN = 20;
export const DESCRIPTION_MAX = 1000;
export const ANNONCES_OUVERTES_MAX = 10;
