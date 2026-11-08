// Compétences du profil public (lot D). Mêmes règles à l'écran, sur le serveur et dans la base
// (public.competences_valides, migration *_competences_ia.sql) : 10 au plus, 1 à 40 caractères, sans doublon,
// sans coordonnées, sans chevrons ni caractère de contrôle. La base protège ; l'appli explique.
import { contientCoordonnees, longueur } from "./publier";

export const COMPETENCES_MAX = 10;
export const COMPETENCE_MAX = 40;

export const MESSAGE_COMPETENCE_COORDONNEES = "Pas de coordonnées dans une compétence (email, numéro, lien, @pseudo) : ton profil est public.";

// Une compétence propre : une seule ligne, espaces en trop retirés, accents tapés en deux morceaux réunis (NFC),
// sans chevrons (la base les refuse : aucun code ne peut entrer dans le profil public)
export function nettoyerCompetence(brut: unknown): string {
  return (typeof brut === "string" ? brut : "")
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f-\u009f<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Pourquoi cette compétence ne peut pas rejoindre la liste (ou rien si elle peut)
export function erreurCompetence(competence: string, liste: readonly string[]): string | undefined {
  if (!competence) return "Écris une compétence.";
  const n = longueur(competence);
  if (n > COMPETENCE_MAX) return `Une compétence fait ${COMPETENCE_MAX} caractères au plus (${n} pour l’instant).`;
  if (contientCoordonnees(competence)) return MESSAGE_COMPETENCE_COORDONNEES;
  if (liste.some((c) => c.toLowerCase() === competence.toLowerCase())) return "Tu as déjà cette compétence.";
  if (liste.length >= COMPETENCES_MAX) return `${COMPETENCES_MAX} compétences au plus : retires-en une pour en ajouter une autre.`;
}

// Liste envoyée par « Valider » : vérifiée entière. Rien n'est corrigé en silence : la première erreur est rendue.
export function validerCompetences(brut: readonly unknown[]): { valeurs: string[]; erreur?: string } {
  const valeurs: string[] = [];
  for (const b of brut) {
    const competence = nettoyerCompetence(b);
    if (!competence) continue;
    const erreur = erreurCompetence(competence, valeurs);
    if (erreur) return { valeurs: [...valeurs, competence], erreur: `« ${competence.slice(0, 60)} » : ${erreur}` };
    valeurs.push(competence);
  }
  return { valeurs };
}

// Compétences proposées par l'IA : jamais enregistrées telles quelles (la personne relit puis valide). Tout ce
// qui ne respecte pas les règles est écarté (trop long, coordonnées, doublon, pas du texte) ; 10 au plus.
export function filtrerCompetencesIA(brut: unknown): string[] {
  if (!Array.isArray(brut)) return [];
  const gardees: string[] = [];
  for (const b of brut) {
    const competence = nettoyerCompetence(b);
    if (competence && !erreurCompetence(competence, gardees)) gardees.push(competence);
  }
  return gardees;
}

// États de l'écran « Tes compétences »
export type EtatCv =
  | { statut: "repos"; reste?: number | null }
  | { statut: "propose"; competences: string[]; reste: number | null }
  | { statut: "erreur"; message: string; reste?: number | null };

export type EtatCompetences = { statut: "saisie"; erreur?: string };
