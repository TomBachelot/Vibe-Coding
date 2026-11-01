// Mot de passe oublié (A7) : demande du lien, puis choix du nouveau mot de passe sur la page ouverte par l'email
// (/auth/nouveau-mot-de-passe?token_hash=…&type=recovery). Rien ne change avant l'appui sur « Enregistrer ».
import { jetonValide } from "./activation";
import { MOT_DE_PASSE_MAX_OCTETS, reglesMotDePasse } from "./inscription";

// Même réponse que l'adresse ait un compte ou non : personne ne peut savoir qui est inscrit
export const MESSAGE_LIEN_ENVOYE = "Si un compte existe pour cette adresse, un lien part dans quelques minutes. Pense à regarder dans les indésirables.";
export const MESSAGE_MEME_MOT_DE_PASSE = "Choisis un mot de passe différent de l’ancien.";

export type EtatDemande = { statut: "saisie"; email?: string; erreur?: string; message?: string } | { statut: "envoye"; message: string };
// Mot de passe changé : l'action ramène à la connexion (/connexion?mot-de-passe=change), sans état à afficher ici
export type EtatNouveau = { statut: "saisie"; erreur?: string; message?: string } | { statut: "expire" };

// Paramètres de l'adresse de la page : le jeton, s'il est complet et du type « recovery », sinon null
export function lireLienRecuperation(params: Record<string, string | string[] | undefined>): string | null {
  if (params.type !== "recovery") return null;
  return jetonValide(params.token_hash) ? params.token_hash : null;
}

// Les règles de l'inscription : 12 caractères, 4 types, 72 octets au plus
export function erreurNouveauMotDePasse(brut: unknown): string | undefined {
  const motDePasse = typeof brut === "string" ? brut : "";
  if (!motDePasse) return "Choisis un mot de passe.";
  if (new TextEncoder().encode(motDePasse).length > MOT_DE_PASSE_MAX_OCTETS) return "Ton mot de passe est trop long : 72 caractères au plus (un accent compte double).";
  const manquent = reglesMotDePasse(motDePasse).filter((r) => !r.ok);
  if (manquent.length) return `Il manque : ${manquent.map((r) => r.manque).join(", ")}.`;
}
