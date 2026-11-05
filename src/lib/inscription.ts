// Règles de l'inscription, les mêmes à l'écran (aide pendant la saisie) et sur le serveur (seule vérification
// qui compte). Supabase Auth applique aussi la règle du mot de passe, et la base celle du prénom.

export type ChampsInscription = { prenom: string; email: string; motDePasse: string };
// Le campus (05/11) est vérifié à part (src/lib/campus.ts) ; son erreur s'affiche avec les autres
export type ErreursInscription = Partial<Record<keyof ChampsInscription | "campus", string>>;

// État de l'écran d'inscription, renvoyé par l'action serveur. Le mot de passe n'y figure jamais.
export type EtatInscription =
  | { statut: "saisie"; valeurs?: { prenom: string; email: string; campus?: string }; erreurs?: ErreursInscription; message?: string }
  | { statut: "envoye"; email: string };

export const PRENOM_MAX = 40;
export const EMAIL_MAX = 254; // RFC 5321
// Inscription réservée aux élèves de l'école. La base applique la même règle (migration *_inscription_ecole.sql).
export const DOMAINE_ECOLE = "mail-esd.com";
// Les deux adresses de l'école (la base applique la même liste : migration *_domaine_mail_esp.sql)
export const DOMAINES_ECOLE = [DOMAINE_ECOLE, "mail-esp.com"] as const;
export const MESSAGE_ECOLE = `Utilise ton adresse de l’école, en @${DOMAINES_ECOLE[0]} ou @${DOMAINES_ECOLE[1]}.`;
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

// Adresse de l'école : la même règle pour l'inscription et le renvoi de l'email d'activation
function erreurAdresse(email: string): string | undefined {
  if (!email) return "Indique ton email.";
  if (!email.includes("@")) return `Ton email doit contenir un @, par exemple prenom@${DOMAINE_ECOLE}.`;
  if (email.length > EMAIL_MAX) return `Ton email doit faire ${EMAIL_MAX} caractères au plus.`;
  if (!EMAIL.test(email)) return `Cet email n’est pas valide, par exemple prenom@${DOMAINE_ECOLE}.`;
  // Domaine exact, après le seul @ : ni sous-domaine, ni adresse piège (…@mail-esd.com.pirate.fr)
  if (!(DOMAINES_ECOLE as readonly string[]).includes(email.split("@")[1])) return MESSAGE_ECOLE;
}

export function validerEmail(brut: unknown): { email: string; erreur?: string } {
  const email = texte(brut).trim().toLowerCase();
  return { email, erreur: erreurAdresse(email) };
}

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

  const erreurEmail = erreurAdresse(valeurs.email);
  if (erreurEmail) erreurs.email = erreurEmail;

  if (!valeurs.motDePasse) erreurs.motDePasse = "Choisis un mot de passe.";
  else if (new TextEncoder().encode(valeurs.motDePasse).length > MOT_DE_PASSE_MAX_OCTETS) erreurs.motDePasse = "Ton mot de passe est trop long : 72 caractères au plus (un accent compte double).";
  else {
    const manquent = reglesMotDePasse(valeurs.motDePasse).filter((r) => !r.ok);
    if (manquent.length) erreurs.motDePasse = `Il manque : ${manquent.map((r) => r.manque).join(", ")}.`;
  }

  return { valeurs, erreurs, valide: Object.keys(erreurs).length === 0 };
}

// Pendant la saisie (écran seulement) : chaque champ est-il déjà bon ? Les mêmes règles que le serveur.
export function champsBons(saisie: ChampsInscription): Record<keyof ChampsInscription, boolean> {
  const { erreurs } = validerInscription(saisie);
  return { prenom: !erreurs.prenom, email: !erreurs.email, motDePasse: !erreurs.motDePasse };
}

// Aide de l'email, qui suit la saisie jusqu'à l'adresse de l'école
export function aideEmail(brut: string): { texte: string; ok: boolean } {
  const email = brut.trim().toLowerCase();
  if (!email) return { texte: "", ok: false };
  if (!erreurAdresse(email)) return { texte: "Adresse de l’école", ok: true };
  if (!email.includes("@")) return { texte: `Ajoute @${DOMAINES_ECOLE[0]} ou @${DOMAINES_ECOLE[1]}`, ok: false };
  const domaine = email.slice(email.lastIndexOf("@") + 1);
  const possibles = DOMAINES_ECOLE.filter((d) => d.startsWith(domaine));
  if (possibles.length) return { texte: `Continue : ${possibles.map((d) => `@${d}`).join(" ou ")}`, ok: false };
  return { texte: `Seulement les adresses @${DOMAINES_ECOLE[0]} et @${DOMAINES_ECOLE[1]}`, ok: false };
}
