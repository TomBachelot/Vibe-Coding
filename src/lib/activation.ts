// Activation du compte (A5) : le lien de l'email ouvre /auth/confirmer?token_hash=…&type=email, et le compte n'est
// activé qu'au clic sur « Activer mon compte » (un antivirus de messagerie qui ouvre le lien n'active rien).

export const MESSAGE_RESEAU = "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.";
export const MESSAGE_INATTENDU = "Une erreur est survenue. Réessaie dans un instant.";
export const MESSAGE_TROP = "Trop de demandes en ce moment : réessaie un peu plus tard.";
// Même réponse que l'adresse ait un compte ou non : personne ne peut savoir qui est inscrit
export const MESSAGE_RENVOI =
  "Si un compte attend d’être activé pour cette adresse, un nouvel email part dans quelques minutes. Pense à regarder dans les indésirables.";

export type EtatActivation = { statut: "attente"; message?: string } | { statut: "active" } | { statut: "expire" };
export type EtatRenvoi = { statut: "saisie"; email?: string; erreur?: string; message?: string } | { statut: "envoye"; message: string };

// Forme d'un jeton de Supabase : lettres, chiffres, tiret et soulignement ; tout le reste est refusé sans appel
const JETON = /^[A-Za-z0-9_-]{16,256}$/;

export function jetonValide(valeur: unknown): valeur is string {
  return typeof valeur === "string" && JETON.test(valeur);
}

// Paramètres de l'adresse de la page : le jeton, s'il est complet et du bon type, sinon null
export function lireLien(params: Record<string, string | string[] | undefined>): string | null {
  if (params.type !== "email") return null;
  return jetonValide(params.token_hash) ? params.token_hash : null;
}
