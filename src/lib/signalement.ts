// Signalement d'une annonce (F4) : une liste fermée de 6 motifs (choix de Tom, QCM du 13/12). La base applique la
// même liste (migration *_messagerie_moderation.sql) : un test vérifie que les deux restent identiques.
export const MOTIFS_SIGNALEMENT = [
  { id: "spam", libelle: "Spam ou publicité" },
  { id: "arnaque", libelle: "Arnaque" },
  { id: "harcelement", libelle: "Harcèlement ou haine" },
  { id: "contenu-sexuel", libelle: "Contenu sexuel" },
  { id: "coordonnees", libelle: "Coordonnées dans l’annonce" },
  { id: "autre", libelle: "Autre" },
] as const;

export type MotifSignalement = (typeof MOTIFS_SIGNALEMENT)[number]["id"];

export const libelleMotif = (id: string) => MOTIFS_SIGNALEMENT.find((m) => m.id === id)?.libelle ?? "Autre";

// Masquage automatique (F5) : à 3 signalements de comptes différents
export const SEUIL_MASQUAGE = 3;

export type EtatSignalement = { statut: "repos" | "envoye" | "deja" | "erreur"; message?: string };
