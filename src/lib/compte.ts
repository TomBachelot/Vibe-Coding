import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";

// Compte connecté, tel que l'en-tête l'affiche : le prénom seulement (jamais l'email ni l'identifiant).
export type Compte = { prenom: string };

// Lu au moment de la visite. Sans cookie de session, Supabase n'est jamais appelé. La session est vérifiée par
// Supabase (getClaims) : un cookie faux, expiré ou illisible compte comme un visiteur.
export async function lireCompte(): Promise<Compte | null> {
  try {
    const { cookies } = await import("next/headers");
    const reserve = await cookies();
    if (!reserve.getAll().some((c) => c.name.startsWith("sb-"))) return null;
    // La vérification de la session compare son expiration à l'heure : seulement au moment de la vraie visite
    await connection();
    const { creerClientServeur } = await import("./supabase/serveur");
    const supabase = await creerClientServeur();
    const { data, error } = await supabase.auth.getClaims();
    if (error || !data?.claims?.sub) return null;
    const prenom = (data.claims.user_metadata as { prenom?: unknown } | undefined)?.prenom;
    return { prenom: typeof prenom === "string" && prenom.trim() ? prenom.trim().slice(0, 40) : "Mon compte" };
  } catch (e) {
    // Les signaux internes de Next (page lue au moment de la visite) doivent passer ; le reste = visiteur
    unstable_rethrow(e);
    return null;
  }
}
