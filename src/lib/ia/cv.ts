import "server-only";
import { extractText, getDocumentProxy } from "unpdf";
import { COMPETENCES_MAX, filtrerCompetencesIA } from "../competences";
import { DICTIONNAIRE } from "./dictionnaire";
import { chercher, normaliser } from "./texte";

export type ErreurIA = "delai" | "panne";
export const DELAI_IA_MS = 20_000;

// Rubriques d'un CV : les compétences qui y sont citées comptent double ; les loisirs ne comptent pas
// (français et anglais : « Skills », « Languages », « Interests »…)
const RUBRIQUE_FORTE = /^(competences?|savoir faire|outils|logiciels|langues|skills|competences techniques|technical skills|languages|tools|software)\b/;
const RUBRIQUE_IGNOREE = /^(centres? d interets?|interets|loisirs|hobbies|passions|interests)\b/;
const RUBRIQUE = /^(competences?|savoir faire|outils|logiciels|langues|skills|technical skills|languages|tools|software|experiences?|experience professionnelle|work experience|formations?|education|parcours|projets?|projects?|centres? d interets?|interets|interests|loisirs|hobbies|passions|contact|profil|profile|summary|a propos|about me)\b/;

// Lit le texte d'un PDF, en mémoire seulement : rien n'est écrit sur le disque ni dans la base
async function lireTexte(pdf: Uint8Array): Promise<string> {
  const document = await getDocumentProxy(pdf);
  const { text } = await extractText(document, { mergePages: true });
  return text;
}

// Compétences reconnues dans le texte d'un CV : seuls les libellés du dictionnaire peuvent sortir, jamais le
// texte du CV (une consigne cachée, un email ou un numéro n'y passent donc jamais). Ordre : les lignes de la
// rubrique « Compétences » d'abord, une compétence par ligne à tour de rôle (chaque domaine du CV est représenté),
// puis le reste du CV de la même façon ; les centres d'intérêt ne comptent pas.
export function competencesDuTexte(texte: string): string[] {
  let rubrique: "normale" | "forte" | "ignoree" = "normale";
  const lignes: Record<"forte" | "normale", string[][]> = { forte: [], normale: [] };
  for (const ligne of texte.split(/\r?\n/)) {
    const n = normaliser(ligne);
    if (RUBRIQUE.test(n) && n.split(" ").length <= 4) {
      rubrique = RUBRIQUE_FORTE.test(n) ? "forte" : RUBRIQUE_IGNOREE.test(n) ? "ignoree" : "normale";
      continue;
    }
    if (rubrique === "ignoree") continue;
    // Dans la ligne : dans l'ordre où elles apparaissent, la plus précise d'abord à position égale
    const trouvees = DICTIONNAIRE.flatMap(({ libelle, motifs }) => {
      const passages = motifs.map((m) => ({ position: chercher(n, m), taille: m.length })).filter((p) => p.position >= 0);
      if (!passages.length) return [];
      const premier = passages.reduce((x, y) => (y.position < x.position || (y.position === x.position && y.taille > x.taille) ? y : x));
      return [{ libelle, ...premier }];
    });
    trouvees.sort((x, y) => x.position - y.position || y.taille - x.taille);
    // Une expression contenue dans une autre plus précise ne compte pas : « photographie » dans « photographie
    // événementielle », « js » dans « node js » (sinon « Node.js » donnerait aussi « JavaScript »)
    const precises = trouvees.filter((t) => !trouvees.some((u) => u !== t && u.position <= t.position && u.position + u.taille >= t.position + t.taille && u.taille > t.taille));
    if (precises.length) lignes[rubrique].push(precises.map((t) => t.libelle));
  }
  const ordre: string[] = [];
  for (const groupe of [lignes.forte, lignes.normale]) {
    for (let rang = 0; groupe.some((l) => l.length > rang); rang++) {
      for (const ligne of groupe) if (ligne[rang] && !ordre.includes(ligne[rang])) ordre.push(ligne[rang]);
    }
  }
  return filtrerCompetencesIA(ordre).slice(0, COMPETENCES_MAX);
}

// IA du CV (D2), maison : le PDF est lu sur notre serveur, en mémoire, puis oublié. 20 secondes au plus.
export async function analyserCv(pdf: Uint8Array): Promise<{ ok: true; competences: string[] } | { ok: false; erreur: ErreurIA }> {
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  const delai = new Promise<"delai">((resoudre) => (minuteur = setTimeout(() => resoudre("delai"), DELAI_IA_MS)));
  try {
    const texte = await Promise.race([lireTexte(pdf), delai]);
    if (texte === "delai") return { ok: false, erreur: "delai" };
    return { ok: true, competences: competencesDuTexte(texte) };
  } catch {
    return { ok: false, erreur: "panne" };
  } finally {
    clearTimeout(minuteur);
  }
}
