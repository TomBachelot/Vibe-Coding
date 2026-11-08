import "server-only";

// Limites des IA par compte et par jour (fiche) : comptées par la base (public.consommer_ia, migration
// *_competences_ia.sql), jamais par l'appli seule. Un appel ne part qu'après le « oui » de la base.
export type UsageIA = "cv" | "redaction" | "suggestion";

type ClientRpc = {
  rpc: (fonction: string, parametres: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
};

export async function consommerIA(supabase: ClientRpc, usage: UsageIA): Promise<"ok" | "limite" | "erreur"> {
  try {
    const { data, error } = await supabase.rpc("consommer_ia", { quoi: usage });
    if (error) return "erreur";
    return data === true ? "ok" : "limite";
  } catch {
    return "erreur";
  }
}

// Ce qu'il reste aujourd'hui (pour l'écran) ; null si la base ne répond pas
export async function resteIA(supabase: ClientRpc, usage: UsageIA): Promise<number | null> {
  try {
    const { data, error } = await supabase.rpc("reste_ia", { quoi: usage });
    return !error && typeof data === "number" ? data : null;
  } catch {
    return null;
  }
}
