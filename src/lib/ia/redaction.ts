import "server-only";
import { PROMPT_REDACTION, SCHEMA_REDACTION, consigneRedaction } from "../../../prompts/redaction";
import { DESCRIPTION_MAX, TITRE_MAX } from "../annonces";
import { COORDONNEE_RETIREE, longueur, masquerCoordonnees, validerAnnonce, type ChampsAnnonce } from "../publier";
import { demanderJson, type ErreurIA } from "./claude";

const texte = (v: unknown) => (typeof v === "string" ? v : "");

// Retire toute coordonnée d'un champ proposé par l'IA (au cas où elle en écrirait malgré la consigne)
function sansCoordonnees(valeur: string): string {
  return masquerCoordonnees(valeur)
    .split(COORDONNEE_RETIREE)
    .join(" ")
    .replace(/[^\S\n]+/g, " ")
    // Seulement virgule et point : en français, « : ; ! ? » gardent leur espace avant
    .replace(/ +([,.])/g, "$1")
    .trim();
}

// Trop long : coupé au dernier mot entier, avec « … » (le formulaire le montre, l'étudiant corrige)
function couper(valeur: string, max: number): string {
  if (longueur(valeur) <= max) return valeur;
  const debut = [...valeur].slice(0, max - 1).join("");
  return `${debut.replace(/\s+\S*$/, "") || debut}…`;
}

// IA de rédaction (D4). Le texte reçu est déjà sans coordonnées (masquées par l'action avant l'appel). La
// proposition est revérifiée avec les règles du formulaire : un champ qui ne les respecte pas reste vide, à
// remplir par l'étudiant (incomplet). Rien n'est publié sans son clic sur « Publier ».
export async function proposerAnnonce(texteSansCoordonnees: string): Promise<{ ok: true; valeurs: ChampsAnnonce; incomplet: boolean } | { ok: false; erreur: ErreurIA }> {
  const reponse = await demanderJson({
    systeme: PROMPT_REDACTION,
    schema: SCHEMA_REDACTION,
    maxTokens: 3000,
    contenu: [{ type: "text", text: consigneRedaction(texteSansCoordonnees) }],
  });
  if (!reponse.ok) return reponse;
  const d = (reponse.donnees ?? {}) as Record<string, unknown>;
  const { valeurs, erreurs } = validerAnnonce({
    type: texte(d.type),
    categorie: texte(d.categorie),
    titre: couper(sansCoordonnees(texte(d.titre)), TITRE_MAX),
    description: couper(sansCoordonnees(texte(d.description)), DESCRIPTION_MAX),
  });
  for (const champ of Object.keys(erreurs) as (keyof ChampsAnnonce)[]) valeurs[champ] = "";
  return { ok: true, valeurs, incomplet: Object.keys(erreurs).length > 0 };
}
