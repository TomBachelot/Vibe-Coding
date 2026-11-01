// Connexion (A6) : règles de saisie et retour à la page d'origine.

export type ChampsConnexion = { email: string; motDePasse: string };
export type ErreursConnexion = Partial<Record<keyof ChampsConnexion, string>>;
// nonActive : le mot de passe est juste, mais le compte attend encore le clic sur le lien de l'email
export type EtatConnexion = { statut: "saisie"; email?: string; erreurs?: ErreursConnexion; message?: string; nonActive?: boolean };

// Un seul message : il ne dit pas si l'adresse a un compte (personne ne peut savoir qui est inscrit)
export const MESSAGE_IDENTIFIANTS = "Email ou mot de passe incorrect.";
export const MESSAGE_NON_ACTIVE = "Ton compte n’est pas encore activé : ouvre le lien reçu par email. Rien reçu ?";
export const MESSAGE_TROP_ESSAIS = "Trop de tentatives : attends quelques minutes, puis réessaie.";

const texte = (v: unknown) => (typeof v === "string" ? v : "");

// Seules la présence des champs et la forme de l'email sont vérifiées : rappeler les règles du mot de passe
// à la connexion ne servirait qu'à deviner
export function validerConnexion(brut: { email: unknown; motDePasse: unknown }) {
  const valeurs: ChampsConnexion = { email: texte(brut.email).trim().toLowerCase(), motDePasse: texte(brut.motDePasse) };
  const erreurs: ErreursConnexion = {};
  if (!valeurs.email) erreurs.email = "Indique ton email.";
  else if (!valeurs.email.includes("@")) erreurs.email = "Ton email doit contenir un @.";
  if (!valeurs.motDePasse) erreurs.motDePasse = "Indique ton mot de passe.";
  return { valeurs, erreurs, valide: Object.keys(erreurs).length === 0 };
}

// Pages du compte vers lesquelles on ne revient jamais après la connexion (boucle, ou action à refaire)
const EXCLUES = ["/connexion", "/inscription", "/auth/"];
const BASE = "https://trokeo.invalid";

// Page d'origine : un chemin de ce site seulement, jamais une adresse vers un autre site (redirection ouverte)
export function cheminSuite(valeur: unknown): string {
  if (typeof valeur !== "string" || valeur.length > 512 || !valeur.startsWith("/") || valeur.startsWith("//") || valeur.includes("\\")) return "/";
  try {
    const url = new URL(valeur, BASE);
    if (url.origin !== BASE) return "/";
    if (EXCLUES.some((page) => url.pathname === page || url.pathname.startsWith(page.endsWith("/") ? page : `${page}/`))) return "/";
    return url.pathname + url.search;
  } catch {
    return "/";
  }
}
