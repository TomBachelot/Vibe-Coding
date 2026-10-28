// Règles de l'inscription, les mêmes à l'écran (aide pendant la saisie) et sur le serveur (seule vérification
// qui compte). Supabase Auth applique aussi la règle du mot de passe, et la base celle du prénom.

export type ChampsInscription = { prenom: string; email: string; motDePasse: string };
export type ErreursInscription = Partial<Record<keyof ChampsInscription, string>>;

// État de l'écran d'inscription, renvoyé par l'action serveur. Le mot de passe n'y figure jamais.
export type EtatInscription =
  | { statut: "saisie"; valeurs?: { prenom: string; email: string }; erreurs?: ErreursInscription; message?: string }
  | { statut: "envoye"; email: string };

export const PRENOM_MAX = 40;
export const EMAIL_MAX = 254; // RFC 5321
// Inscription réservée aux élèves de l'école. La base applique la même règle (migration *_inscription_ecole.sql).
export const DOMAINE_ECOLE = "mail-esd.com";
export const MESSAGE_ECOLE = `Utilise ton adresse de l’école, en @${DOMAINE_ECOLE}.`;
export const MOT_DE_PASSE_MIN = 12;
export const MOT_DE_PASSE_MAX_OCTETS = 72; // bcrypt, utilisé par Supabase, ignore la suite
// Les caractères spéciaux reconnus par Supabase Auth (documentation « Password security »)
export const SYMBOLES = "!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~";

export type RegleMotDePasse = { id: "longueur" | "minuscule" | "majuscule" | "chiffre" | "special"; libelle: string; manque: string; ok: boolean };

// Comme Supabase : seules les lettres a-z et A-Z comptent comme minuscule ou majuscule
export function reglesMotDePasse(motDePasse: string): RegleMotDePasse[] {
  return [
    { id: "longueur", libelle: "12 caractères au moins", manque: "12 caractères au moins", ok: [...motDePasse].length >= MOT_DE_PASSE_MIN },
    { id: "minuscule", libelle: "une minuscule (a-z)", manque: "une minuscule", ok: /[a-z]/.test(motDePasse) },
    { id: "majuscule", libelle: "une majuscule (A-Z)", manque: "une majuscule", ok: /[A-Z]/.test(motDePasse) },
    { id: "chiffre", libelle: "un chiffre (0-9)", manque: "un chiffre", ok: /[0-9]/.test(motDePasse) },
    { id: "special", libelle: "un caractère spécial (! ? @ # …)", manque: "un caractère spécial", ok: [...motDePasse].some((c) => SYMBOLES.includes(c)) },
  ];
}

// Adresse email valide selon la norme HTML (WHATWG), la même règle que les navigateurs
const EMAIL = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
// Prénom : lettres de toutes les langues (accents compris), espaces, tirets, apostrophes et points ; commence par
// une lettre. Ni chiffre, ni @, ni lien : aucune coordonnée ne peut entrer dans le profil public.
const PRENOM = /^\p{L}[\p{L}\p{M} '’.-]*$/u;

const texte = (v: unknown) => (typeof v === "string" ? v : "");

export function validerInscription(brut: { prenom: unknown; email: unknown; motDePasse: unknown }) {
  const valeurs: ChampsInscription = {
    prenom: texte(brut.prenom).trim().replace(/\s+/g, " "),
    email: texte(brut.email).trim().toLowerCase(),
    motDePasse: texte(brut.motDePasse),
  };
  const erreurs: ErreursInscription = {};

  if (!valeurs.prenom) erreurs.prenom = "Indique ton prénom.";
  else if ([...valeurs.prenom].length > PRENOM_MAX) erreurs.prenom = `Ton prénom doit faire ${PRENOM_MAX} caractères au plus.`;
  else if (!PRENOM.test(valeurs.prenom)) erreurs.prenom = "Ton prénom ne peut contenir que des lettres, des espaces, des tirets et des apostrophes.";

  if (!valeurs.email) erreurs.email = "Indique ton email.";
  else if (!valeurs.email.includes("@")) erreurs.email = `Ton email doit contenir un @, par exemple prenom@${DOMAINE_ECOLE}.`;
  else if (valeurs.email.length > EMAIL_MAX) erreurs.email = `Ton email doit faire ${EMAIL_MAX} caractères au plus.`;
  else if (!EMAIL.test(valeurs.email)) erreurs.email = `Cet email n’est pas valide, par exemple prenom@${DOMAINE_ECOLE}.`;
  // Domaine exact, après le seul @ : ni sous-domaine, ni adresse piège (…@mail-esd.com.pirate.fr)
  else if (valeurs.email.split("@")[1] !== DOMAINE_ECOLE) erreurs.email = MESSAGE_ECOLE;

  if (!valeurs.motDePasse) erreurs.motDePasse = "Choisis un mot de passe.";
  else if (new TextEncoder().encode(valeurs.motDePasse).length > MOT_DE_PASSE_MAX_OCTETS) erreurs.motDePasse = "Ton mot de passe est trop long : 72 caractères au plus (un accent compte double).";
  else {
    const manquent = reglesMotDePasse(valeurs.motDePasse).filter((r) => !r.ok);
    if (manquent.length) erreurs.motDePasse = `Il manque : ${manquent.map((r) => r.manque).join(", ")}.`;
  }

  return { valeurs, erreurs, valide: Object.keys(erreurs).length === 0 };
}
