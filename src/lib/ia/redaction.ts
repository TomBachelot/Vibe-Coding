import "server-only";
import type { Categorie } from "../annonces";
import { DESCRIPTION_MAX, TITRE_MAX } from "../annonces";
import { COORDONNEE_RETIREE, longueur, masquerCoordonnees, validerAnnonce, type ChampsAnnonce } from "../publier";
import { chercher, normaliser } from "./texte";

// Indices du type d'annonce : le premier trouvé dans le texte l'emporte (« je cherche quelqu'un qui fait… »)
const INDICES_CHERCHE = ["je cherche", "on cherche", "nous cherchons", "cherche", "recherche", "a la recherche", "besoin", "il me faut", "quelqu un pour", "qui peut", "qui pourrait"];
const INDICES_PROPOSE = ["je propose", "propose", "je fais", "je peux", "j offre", "offre", "je donne", "je m occupe", "je cree", "je code", "je monte", "je realise", "je filme", "je photographie", "dispo pour", "disponible pour", "je vous aide", "je t aide"];

// Mots qui désignent chaque univers : l'univers le plus cité l'emporte, à égalité le premier cité ; sinon « Autre »
const INDICES_UNIVERS: Record<Exclude<Categorie, "autre">, string[]> = {
  photo: ["photo", "photos", "photographe", "photographie", "reflex", "shooting", "portrait", "portraits", "appareil photo", "objectif", "retouche", "retouches", "lightroom", "book"],
  video: ["video", "videos", "montage", "monter", "tournage", "filmer", "film", "court metrage", "clip", "aftermovie", "reel", "reels", "youtube", "camera", "premiere pro", "sous titres"],
  dev: ["site", "site web", "site internet", "code", "coder", "developpeur", "developpement", "application", "appli", "app", "web", "react", "python", "javascript", "bug", "programmation", "bot", "wordpress"],
  "community-management": ["reseaux sociaux", "instagram", "insta", "tiktok", "linkedin", "community", "community manager", "posts", "publications", "stories", "abonnes"],
  "logement-coloc": ["coloc", "colocation", "colocataire", "logement", "appartement", "appart", "chambre", "studio", "loyer", "sous location", "sous louer", "bail", "meuble"],
  covoiturage: ["covoit", "covoiturage", "trajet", "trajets", "voiture", "conduire", "conducteur", "route", "aller retour", "essence"],
};

const SALUTATIONS = /^(salut|bonjour|bonsoir|hello|coucou|hey|yo)\b[\s,!.]*/i;

function premierIndice(texte: string, indices: string[]): number {
  const positions = indices.map((i) => chercher(texte, i)).filter((p) => p >= 0);
  return positions.length ? Math.min(...positions) : -1;
}

export function deviner(texte: string): { type: string; categorie: Categorie } {
  const n = normaliser(texte);
  const cherche = premierIndice(n, INDICES_CHERCHE);
  const propose = premierIndice(n, INDICES_PROPOSE);
  const type = cherche < 0 && propose < 0 ? "" : propose < 0 || (cherche >= 0 && cherche < propose) ? "cherche" : "propose";

  let meilleure: { categorie: Categorie; score: number; position: number } = { categorie: "autre", score: 0, position: Infinity };
  for (const [categorie, indices] of Object.entries(INDICES_UNIVERS) as [Categorie, string[]][]) {
    const trouves = indices.map((i) => chercher(n, i)).filter((p) => p >= 0);
    if (!trouves.length) continue;
    const position = Math.min(...trouves);
    if (trouves.length > meilleure.score || (trouves.length === meilleure.score && position < meilleure.position)) meilleure = { categorie, score: trouves.length, position };
  }
  return { type, categorie: meilleure.categorie };
}

// Retire toute coordonnée (déjà masquées par l'action : c'est une seconde sécurité)
function sansCoordonnees(valeur: string): string {
  return masquerCoordonnees(valeur)
    .split(COORDONNEE_RETIREE)
    .join(" ")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ +([,.])/g, "$1")
    .trim();
}

const majuscule = (s: string) => (s ? s[0].toLocaleUpperCase("fr") + s.slice(1) : s);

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
  return couper(majuscule(phrase.replace(/[\s,;:]+$/, "")), TITRE_MAX);
}

// La description : le texte de l'étudiant, mis au propre (rien n'est inventé)
export function descriptionDe(texte: string): string {
  const propre = majuscule(texte.replace(SALUTATIONS, "").replace(/[^\S\n]+/g, " ").trim());
  return couper(/[.!?…)]$/.test(propre) ? propre : `${propre}.`, DESCRIPTION_MAX);
}

// IA de rédaction (D4), maison : type, univers, titre et description tirés du texte en vrac, sur notre serveur.
// La proposition est revérifiée avec les règles du formulaire : un champ qui ne les respecte pas reste vide, à
// remplir par l'étudiant (incomplet). Rien n'est publié sans son clic sur « Publier ».
export function proposerAnnonce(texteSansCoordonnees: string): { valeurs: ChampsAnnonce; incomplet: boolean } {
  const texte = sansCoordonnees(texteSansCoordonnees);
  const { type, categorie } = deviner(texte);
  const { valeurs, erreurs } = validerAnnonce({ type, categorie, titre: titreDe(texte), description: descriptionDe(texte) });
  for (const champ of Object.keys(erreurs) as (keyof ChampsAnnonce)[]) valeurs[champ] = "";
  return { valeurs, incomplet: Object.keys(erreurs).length > 0 };
}
