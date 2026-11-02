import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";

// Le compte connecté, avec son identifiant : pour reconnaître l'auteur d'une annonce ou les participants d'une
// demande à l'écran. La protection reste la RLS de la base ; l'identifiant ne sert qu'à choisir l'affichage.
export type Session = { id: string; prenom: string };

export async function lireSession(): Promise<Session | null> {
  try {
    const { cookies } = await import("next/headers");
    const reserve = await cookies();
    if (!reserve.getAll().some((c) => c.name.startsWith("sb-"))) return null;
    await connection();
    const { creerClientServeur } = await import("./supabase/serveur");
    const supabase = await creerClientServeur();
    const { data, error } = await supabase.auth.getClaims();
    const sub = data?.claims?.sub;
    if (error || !data || typeof sub !== "string") return null;
    const prenom = (data.claims.user_metadata as { prenom?: unknown } | undefined)?.prenom;
    return { id: sub, prenom: typeof prenom === "string" && prenom.trim() ? prenom.trim().slice(0, 40) : "Mon compte" };
  } catch (e) {
    unstable_rethrow(e);
    return null;
  }
}
