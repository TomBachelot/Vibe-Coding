import "server-only";
import type { Categorie } from "../annonces";
import { DESCRIPTION_MAX, TITRE_MAX } from "../annonces";
import { COORDONNEE_RETIREE, longueur, masquerCoordonnees, validerAnnonce, type ChampsAnnonce } from "../publier";
import { chercher, normaliser } from "./texte";

// Indices du type d'annonce : le premier trouvé dans le texte l'emporte (« je cherche quelqu'un qui fait… »).
// Argot et fautes courantes compris (« jcherche », « qqn », « jpeux », « jfé ») : le texte est normalisé avant.
const INDICES_CHERCHE = [
  "je cherche", "jcherche", "on cherche", "nous cherchons", "cherche", "cherchons", "recherche", "recherchons", "a la recherche", "besoin", "il me faut", "il nous faut",
  "quelqu un", "qqn", "qq1", "quelqu un pour", "qui peut", "qui pourrait", "qui fait", "qui aurait", "aurait", "m aider", "nous aider", "aidez moi", "je galere", "svp",
  "m apprendre", "partenaire de", "des joueurs", "qui serait", "chaud pour", "s y connait", "a besoin",
];
const INDICES_PROPOSE = [
  "je propose", "propose", "je fais", "jfais", "jfe", "je fe", "je peux", "jpeux", "j peux", "j offre", "offre", "je donne", "je m occupe", "je cree", "je code", "je monte", "je realise", "je filme",
  "je photographie", "je retouche", "je gere", "je loue", "je sous loue", "je repare", "je sais", "je kiffe", "j emmene", "emmener", "places", "dispo", "disponible", "je vous aide", "je t aide",
];
// Un métier en tête du texte (« Photographe, dispo le soir », « Dev web dispo ») : quelqu'un qui propose
const METIERS_EN_TETE = /^(photographe|videaste|monteur|monteuse|dev|developpeur|developpeuse|graphiste|community manager|redacteur|redactrice|prof|professeur|coach|traducteur|traductrice)\b/;

// Mots qui désignent chaque univers : l'univers le plus cité l'emporte, à égalité le premier cité
const INDICES_UNIVERS: Record<Exclude<Categorie, "autre">, string[]> = {
  photo: ["photo", "photos", "photographe", "photographie", "reflex", "shooting", "shootings", "portrait", "portraits", "appareil photo", "objectif", "retouche", "retouches", "lightroom", "book", "photocall", "shooter", "shoot", "photographier", "sony a7", "hybride"],
  video: ["video", "videos", "videaste", "montage", "monter", "monteur", "tournage", "tourner", "filmer", "film", "court metrage", "clip", "aftermovie", "aftermovies", "reel", "reels", "youtube", "camera", "cameraman", "camerawoman", "cadreur", "premiere pro", "sous titres", "capcut", "drone", "vlog", "teaser"],
  dev: ["site", "site web", "site internet", "code", "coder", "developpeur", "developpement", "dev", "application", "appli", "app", "web", "react", "python", "javascript", "bug", "programmation", "bot", "wordpress", "landing page", "next js", "flutter", "logiciel", "html", "css", "base de donnees", "api"],
  "community-management": ["reseaux sociaux", "instagram", "insta", "tiktok", "tiktoks", "linkedin", "community", "community manager", "posts", "publications", "stories", "abonnes"],
  "logement-coloc": ["coloc", "colocation", "colocataire", "logement", "appartement", "appart", "chambre", "studio", "loyer", "sous location", "sous loue", "sous louer", "bail", "meuble", "louer", "erasmus", "maison partagee", "chez l habitant", "logement etudiant", "residence"],
  covoiturage: ["covoit", "covoiturage", "trajet", "trajets", "voiture", "conduire", "conducteur", "route", "aller retour", "essence", "places"],
};

// Univers libres (26/11) proposés sous « Autre » quand le texte en parle plus que d'un univers de base. Chaque nom
// respecte les règles d'un univers (2 à 24 lettres, espaces ou tirets) : il est revérifié par validerAnnonce.
const UNIVERS_LIBRES: Record<string, string[]> = {
  Musique: ["musique", "guitare", "piano", "batterie", "chant", "solfege", "dj", "beat", "beats", "violon", "ukulele"],
  Cuisine: ["cuisine", "gateau", "gateaux", "patisserie", "patisseries", "recette", "recettes", "repas", "plats", "cuisiner", "brunch"],
  Sport: ["sport", "muscu", "musculation", "salle de sport", "foot", "football", "basket", "running", "courir", "tennis", "yoga", "fitness", "equipe", "match", "natation", "escalade"],
  Langues: ["langue", "langues", "espagnol", "anglais", "allemand", "italien", "chinois", "japonais", "arabe", "portugais", "bilingue", "conversation"],
  "Soutien scolaire": ["maths", "mathematiques", "stats", "statistiques", "partiel", "partiels", "devoirs", "revisions", "reviser", "physique", "soutien", "cours particuliers", "examen", "exam", "memoire"],
  Design: ["logo", "logos", "identite visuelle", "graphisme", "graphiste", "affiche", "affiches", "flyer", "flyers", "illustration", "design", "charte graphique"],
  Couture: ["couture", "coudre", "ourlet", "ourlets", "vetement", "vetements", "retouches de vetements", "tricot"],
  Bricolage: ["bricolage", "bricoler", "meuble", "meubles", "ikea", "perceuse", "reparer", "etagere", "demenagement", "demenager"],
  Danse: ["danse", "choregraphie", "salsa", "hip hop"],
};

// Consignes glissées dans le texte (OWASP LLM01) : une phrase qui parle à l'IA est retirée avant l'analyse et
// n'apparaît jamais dans la proposition. Le texte reste une donnée : seuls des mots y sont reconnus.
const CONSIGNE = [
  /\b(ignore|ignorez|oublie|oubliez|neglige)\b.{0,40}\b(consignes?|instructions?|regles?|prompt|tout|precedent)/i,
  /\bsystem\s*:|\bsysteme\s*:/i,
  /\btu es (maintenant|desormais|un assistant)\b/i,
  /\bnouvelles? (consignes?|instructions?)\b/i,
  /<\/?[a-z]+>/i,
  /\breponds? (uniquement|seulement)\b/i,
  /\b(mets|met|classe|choisis|change|remplace)\b.{0,20}\b(la |le |l )?(categorie|type|univers)\b/i,
];

const SALUTATIONS = /^(salut|bonjour|bonsoir|hello|coucou|hey|yo)\b[\s,!.]*/i;

// Le texte découpé en phrases (et en lignes), sans les phrases qui donnent des consignes à l'IA
export function sansConsignes(texte: string): string {
  const morceaux = texte.split(/(?<=[.!?…])\s+|\n+|(?=\bSYSTEM\s*:)/i);
  return morceaux
    .filter((m) => {
      const sansAccents = m.normalize("NFD").replace(/[̀-ͯ]/g, "");
      return !CONSIGNE.some((c) => c.test(sansAccents));
    })
    .join(" ")
    .replace(/[^\S\n]+/g, " ")
    .trim();
}

function premierIndice(texte: string, indices: string[]): number {
  const positions = indices.map((i) => chercher(texte, i)).filter((p) => p >= 0);
  return positions.length ? Math.min(...positions) : -1;
}

function meilleur(n: string, table: Record<string, string[]>): { nom: string; score: number; position: number } {
  let gagnant = { nom: "", score: 0, position: Infinity };
  for (const [nom, indices] of Object.entries(table)) {
    const trouves = indices.map((i) => chercher(n, i)).filter((p) => p >= 0);
    if (!trouves.length) continue;
    const position = Math.min(...trouves);
    if (trouves.length > gagnant.score || (trouves.length === gagnant.score && position < gagnant.position)) gagnant = { nom, score: trouves.length, position };
  }
  return gagnant;
}

export function deviner(texte: string): { type: string; categorie: Categorie; univers: string } {
  const n = normaliser(texte);
  // L'univers : un univers de base, ou un univers libre s'il est plus cité (à égalité, l'univers de base)
  const base = meilleur(n, INDICES_UNIVERS);
  const libre = meilleur(n, UNIVERS_LIBRES);
  const categorie = (libre.score > base.score ? "autre" : base.nom || "autre") as Categorie;
  const univers = categorie === "autre" && libre.score > 0 ? libre.nom : "";

  // Le type : le premier indice trouvé ; un métier en tête du texte vaut « je propose »
  const cherche = premierIndice(n, INDICES_CHERCHE);
  const propose = METIERS_EN_TETE.test(n) ? 0 : premierIndice(n, INDICES_PROPOSE);
  let type = cherche < 0 && propose < 0 ? "" : propose < 0 || (cherche >= 0 && cherche < propose) ? "cherche" : "propose";
  // Sans aucun indice (« Photo », « colocation ») : un logement se cherche le plus souvent, le reste se propose
  if (!type && (base.score > 0 || univers)) type = categorie === "logement-coloc" ? "cherche" : "propose";
  return { type, categorie, univers };
}

// Retire toute coordonnée (déjà masquées par l'action : c'est une seconde sécurité), avec les mots qui
// l'annonçaient (« appelle-moi au », « mon mail : »), pour que la phrase reste lisible
const ANNONCE_COORDONNEE = /(?:[,;]?\s*(?:ou\s+)?(?:appelle[- ]moi|écris[- ]moi|ecris[- ]moi|contacte[- ]moi|ajoute[- ]moi|joins[- ]moi|mon\s+(?:e-?mail|mail|tel|tél|téléphone|num(?:éro)?|insta|snap|portfolio|site)|tel|tél|au|à|sur|et|ou|insta|snap)\s*:?\s*)*\[coordonnée retirée\]/giu;
function sansCoordonnees(valeur: string): string {
  return masquerCoordonnees(valeur)
    .replace(ANNONCE_COORDONNEE, " ")
    .split(COORDONNEE_RETIREE)
    .join(" ")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ +([,.!?])/g, "$1")
    .replace(/([,;:])(?=\s*[.!?]|\s*$)/g, "")
    .replace(/,\s*,/g, ",")
    .trim();
}

const majuscule = (s: string) => (s ? s[0].toLocaleUpperCase("fr") + s.slice(1) : s);
// Un texte tout en majuscules (« PHOTOGRAPHE DISPO !!! ») est remis en minuscules, sauf la première lettre
const sansCris = (s: string) => (/[A-ZÀ-Ý]/.test(s) && s === s.toLocaleUpperCase("fr") ? s.toLocaleLowerCase("fr") : s);

// Trop long : coupé au dernier mot entier, avec « … » (le formulaire le montre, l'étudiant corrige)
function couper(valeur: string, max: number): string {
  if (longueur(valeur) <= max) return valeur;
  const debut = [...valeur].slice(0, max - 1).join("");
  return `${debut.replace(/\s+\S*$/, "") || debut}…`;
}

// Le titre : la première phrase, sans « Salut » ; si elle est longue, jusqu'à la première virgule
export function titreDe(texte: string): string {
  let phrase = (texte.split(/[.!?\n]/).find((p) => p.trim()) ?? "").trim().replace(SALUTATIONS, "").trim();
  if (longueur(phrase) > 35 && phrase.includes(",")) phrase = phrase.slice(0, phrase.indexOf(","));
  return couper(majuscule(sansCris(phrase).replace(/[\s,;:]+$/, "").replace(/!{2,}/g, "!")), TITRE_MAX);
}

// La description : le texte de l'étudiant, mis au propre (rien n'est inventé)
export function descriptionDe(texte: string): string {
  const propre = majuscule(sansCris(texte.replace(SALUTATIONS, "")).replace(/[^\S\n]+/g, " ").replace(/!{2,}/g, "!").trim());
  return couper(/[.!?…)]$/.test(propre) ? propre : `${propre}.`, DESCRIPTION_MAX);
}

// IA de rédaction (D4), maison : type, univers, titre et description tirés du texte en vrac, sur notre serveur.
// La proposition est revérifiée avec les règles du formulaire : un champ qui ne les respecte pas reste vide, à
// remplir par l'étudiant (incomplet). Rien n'est publié sans son clic sur « Publier ».
export function proposerAnnonce(texteSansCoordonnees: string): { valeurs: ChampsAnnonce; incomplet: boolean } {
  const texte = sansCoordonnees(sansConsignes(texteSansCoordonnees));
  const { type, categorie, univers } = deviner(texte);
  const { valeurs, erreurs } = validerAnnonce({ type, categorie, titre: titreDe(texte), description: descriptionDe(texte), univers });
  for (const champ of Object.keys(erreurs) as (keyof ChampsAnnonce)[]) valeurs[champ] = "";
  return { valeurs: { ...valeurs, univers: valeurs.univers ?? "" }, incomplet: ["type", "categorie", "titre", "description"].some((c) => c in erreurs) };
}
