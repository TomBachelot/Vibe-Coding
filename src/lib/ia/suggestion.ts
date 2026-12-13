import "server-only";
import { CATEGORIES } from "../annonces";
import { contientCoordonnees, masquerCoordonnees } from "../publier";
import { DELAI_IA_MS, type ErreurIA } from "./cv";
import { DICTIONNAIRE } from "./dictionnaire";
import { sansConsignes } from "./redaction";
import { chercher, normaliser } from "./texte";

// IA de suggestion (G2), maison : la base a présélectionné les profils dont les compétences touchent l'univers de
// l'annonce (candidats_suggestion : jamais l'auteur, jamais un profil qui a refusé, prénom et compétences
// seulement). L'IA en classe 5 au plus, avec une raison d'une phrase. Ce qui entre : le texte de l'annonce (une
// donnée, nettoyé de ses coordonnées et des phrases qui parlent à l'IA) et des profils publics. Ce qui sort :
// l'identifiant, le prénom et une raison faite seulement des compétences du profil (libellés vérifiés par la
// base, sans coordonnée), revérifiée avant l'affichage. Rien ne part vers un autre service.

export const SUGGESTIONS_MAX = 5;

export type Candidat = { profil: string; prenom: string; competences: string[]; correspondances: number };
export type Suggestion = { profil: string; prenom: string; raison: string; competences: string[] };
export type AnnonceASuggerer = { titre: string; description: string; categorie: string; univers?: string | null };

const MOTS_VIDES = new Set([
  "avec", "pour", "dans", "chez", "mais", "donc", "sans", "sous", "vers", "entre", "tres", "plus", "moins", "tout", "tous", "toute", "toutes",
  "cherche", "cherchons", "recherche", "besoin", "quelqu", "quelque", "personne", "faire", "aide", "aider", "merci", "bonjour", "salut", "notre", "votre", "leur",
  "cette", "celui", "celle", "comme", "aussi", "avoir", "etre", "fait", "peux", "peut", "veux", "voudrais", "serait", "heures", "heure", "jour", "jours",
  "semaine", "soir", "soiree", "mois", "annee", "campus", "ecole", "asso", "association", "petit", "petite", "grand", "grande", "bien", "super",
]);

const racine = (mot: string) => mot.slice(0, 5);

// Les mots porteurs de l'annonce (4 lettres ou plus, hors mots vides), et les compétences du dictionnaire qu'elle cite
function lireAnnonce(a: AnnonceASuggerer) {
  const texte = normaliser(sansConsignes(masquerCoordonnees(`${a.titre}. ${a.description}`)));
  const mots = new Set(texte.split(" ").filter((m) => m.length >= 4 && !MOTS_VIDES.has(m)).map(racine));
  // Comme pour le CV : une expression contenue dans une plus précise ne compte pas (« photos » dans « photos de
  // soirées » : c'est de la photo d'événement que l'annonce demande)
  const passages = DICTIONNAIRE.flatMap(({ libelle, motifs }) =>
    motifs.map((m) => ({ libelle, position: chercher(texte, m), taille: normaliser(m).length })).filter((p) => p.position >= 0),
  );
  const precis = passages.filter((p) => !passages.some((q) => q.libelle !== p.libelle && q.position <= p.position && q.position + q.taille >= p.position + p.taille && q.taille > p.taille));
  const citees = new Set(precis.map((p) => p.libelle));
  return { mots, citees };
}

// Ce qu'une compétence apporte à cette annonce : citée telle quelle (6), un mot en commun (2), rien (0)
function poids(competence: string, annonce: ReturnType<typeof lireAnnonce>): number {
  if (annonce.citees.has(competence)) return 6;
  const mots = normaliser(competence).split(" ").filter((m) => m.length >= 4 && !MOTS_VIDES.has(m));
  return mots.some((m) => annonce.mots.has(racine(m))) ? 2 : 0;
}

const nomUnivers = (a: AnnonceASuggerer) => (a.categorie === "autre" && a.univers ? a.univers : (CATEGORIES.find((c) => c.id === a.categorie)?.libelle ?? "Autre"));

const guillemets = (liste: string[]) => (liste.length === 1 ? `« ${liste[0]} »` : `${liste.slice(0, -1).map((c) => `« ${c} »`).join(", ")} et « ${liste[liste.length - 1]} »`);

// Les compétences montrables : jamais une coordonnée (déjà vérifié par la base, revérifié ici)
const sures = (competences: string[]) => competences.filter((c) => typeof c === "string" && c.length > 0 && c.length <= 40 && !contientCoordonnees(c));

function raisonDe(cles: string[], parTexte: boolean, univers: string): string {
  return parTexte ? `A ${guillemets(cles)} dans ses compétences : ce que demande ton annonce.` : `A ${guillemets(cles)} dans ses compétences, dans l’univers ${univers}.`;
}

// Le classement : poids des compétences pour cette annonce, plus 1 par compétence de l'univers (présélection)
export function classerCandidats(annonce: AnnonceASuggerer, candidats: Candidat[]): Suggestion[] {
  const lue = lireAnnonce(annonce);
  const univers = nomUnivers(annonce);
  const libre = candidats.every((c) => c.correspondances === 0); // univers libre inconnu : le texte seul décide
  return candidats
    .map((c) => {
      const competences = sures(c.competences);
      const notees = competences.map((comp) => ({ comp, p: poids(comp, lue) })).sort((x, y) => y.p - x.p);
      const parTexte = notees.filter((n) => n.p > 0);
      const score = parTexte.reduce((s, n) => s + n.p, 0) + c.correspondances;
      const cles = (parTexte.length ? parTexte.map((n) => n.comp) : competences).slice(0, 2);
      return { c, competences, score, parTexte: parTexte.length > 0, cles };
    })
    .filter((x) => x.cles.length > 0 && (!libre || x.parTexte))
    .sort((x, y) => y.score - x.score || y.c.correspondances - x.c.correspondances || x.c.prenom.localeCompare(y.c.prenom, "fr"))
    .slice(0, SUGGESTIONS_MAX)
    .map((x) => ({ profil: x.c.profil, prenom: x.c.prenom, raison: raisonDe(x.cles, x.parTexte, univers), competences: x.competences.slice(0, 3) }));
}

// Sans l'IA (panne, délai, limite du jour) : la présélection de la base, déjà triée par nombre de compétences de
// l'univers, avec une raison simple
export function trierParCategorie(annonce: AnnonceASuggerer, candidats: Candidat[]): Suggestion[] {
  const univers = nomUnivers(annonce);
  return candidats
    .map((c) => ({ c, competences: sures(c.competences) }))
    .filter((x) => x.competences.length > 0)
    .slice(0, SUGGESTIONS_MAX)
    .map(({ c, competences }) => ({ profil: c.profil, prenom: c.prenom, raison: `Compétences dans l’univers ${univers}.`, competences: competences.slice(0, 3) }));
}

// Ce qui s'affiche est revérifié : un identifiant présélectionné, un prénom et une raison sans coordonnée
function verifier(suggestions: Suggestion[], candidats: Candidat[]): Suggestion[] {
  const permis = new Map(candidats.map((c) => [c.profil, c]));
  return suggestions.filter((s) => permis.get(s.profil)?.prenom === s.prenom && !contientCoordonnees(s.raison)).slice(0, SUGGESTIONS_MAX);
}

export type ResultatSuggestion = { ok: true; suggestions: Suggestion[] } | { ok: false; erreur: ErreurIA; suggestions: Suggestion[] };

// L'IA, 20 secondes au plus ; en cas de panne ou de délai, le tri par catégorie s'affiche quand même
export async function suggerer(annonce: AnnonceASuggerer, candidats: Candidat[], classer: typeof classerCandidats = classerCandidats, delaiMs = DELAI_IA_MS): Promise<ResultatSuggestion> {
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  const delai = new Promise<"delai">((resoudre) => (minuteur = setTimeout(() => resoudre("delai"), delaiMs)));
  try {
    const r = await Promise.race([Promise.resolve().then(() => classer(annonce, candidats)), delai]);
    if (r === "delai") return { ok: false, erreur: "delai", suggestions: verifier(trierParCategorie(annonce, candidats), candidats) };
    return { ok: true, suggestions: verifier(r, candidats) };
  } catch {
    return { ok: false, erreur: "panne", suggestions: verifier(trierParCategorie(annonce, candidats), candidats) };
  } finally {
    clearTimeout(minuteur);
  }
}
