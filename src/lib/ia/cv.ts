import "server-only";
import { CONSIGNE_CV, PROMPT_CV, SCHEMA_CV } from "../../../prompts/cv";
import { filtrerCompetencesIA } from "../competences";
import { demanderJson, type ErreurIA } from "./claude";

// IA du CV (D2) : le PDF part vers l'IA en mémoire seulement (jamais écrit sur disque ni dans la base), puis
// la réponse est filtrée (10 compétences au plus, 40 caractères, aucune coordonnée) avant l'écran de relecture.
export async function analyserCv(pdf: Uint8Array): Promise<{ ok: true; competences: string[] } | { ok: false; erreur: ErreurIA }> {
  const reponse = await demanderJson({
    systeme: PROMPT_CV,
    schema: SCHEMA_CV,
    maxTokens: 3000,
    contenu: [
      { type: "document", source: { type: "base64", media_type: "application/pdf", data: Buffer.from(pdf).toString("base64") } },
      { type: "text", text: CONSIGNE_CV },
    ],
  });
  if (!reponse.ok) return reponse;
  const donnees = reponse.donnees as { competences?: unknown } | null;
  return { ok: true, competences: filtrerCompetencesIA(donnees?.competences) };
}
