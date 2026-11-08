import "server-only";
import Anthropic, { APIConnectionTimeoutError, APIUserAbortError } from "@anthropic-ai/sdk";
import type { ContentBlockParam } from "@anthropic-ai/sdk/resources/messages";

// Appel à l'IA d'Anthropic, toujours depuis le serveur : la clé (ANTHROPIC_API_KEY, variable Vercel sans préfixe
// NEXT_PUBLIC_) n'arrive jamais dans le navigateur. Modèle Haiku (fiche), réponse imposée en JSON (format
// json_schema), 20 secondes au plus, sans nouvel essai automatique (au-delà, la solution sans IA prend le relais).
export const MODELE_IA = "claude-haiku-5-5";
export const DELAI_IA_MS = 20_000;

export type ErreurIA = "indisponible" | "delai" | "panne";
export type ReponseIA = { ok: true; donnees: unknown } | { ok: false; erreur: ErreurIA };

// Sans clé, l'IA est « pas encore disponible » : aucun appel, et rien n'est compté dans les limites du jour
export const iaConfiguree = () => Boolean(process.env.ANTHROPIC_API_KEY?.trim());

export async function demanderJson({
  systeme,
  contenu,
  schema,
  maxTokens = 4000,
}: {
  systeme: string;
  contenu: ContentBlockParam[];
  schema: Record<string, unknown>;
  maxTokens?: number;
}): Promise<ReponseIA> {
  if (!iaConfiguree()) return { ok: false, erreur: "indisponible" };
  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: DELAI_IA_MS, maxRetries: 0 });
    const reponse = await client.messages.create({
      model: MODELE_IA,
      max_tokens: maxTokens,
      system: systeme,
      // Effort bas : une extraction simple, rapide (la limite de 20 s compte réflexion comprise)
      output_config: { effort: "low", format: { type: "json_schema", schema } },
      messages: [{ role: "user", content: contenu }],
    });
    // Refus, réponse coupée : traités comme une panne (message clair et solution sans IA)
    if (reponse.stop_reason !== "end_turn") return { ok: false, erreur: "panne" };
    const texte = reponse.content.find((bloc) => bloc.type === "text")?.text;
    if (!texte) return { ok: false, erreur: "panne" };
    return { ok: true, donnees: JSON.parse(texte) as unknown };
  } catch (e) {
    if (e instanceof APIConnectionTimeoutError || e instanceof APIUserAbortError) return { ok: false, erreur: "delai" };
    return { ok: false, erreur: "panne" };
  }
}
