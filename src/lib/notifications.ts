import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";

// Nombre de notifications du compte connecté (C6) : demandes reçues pas encore ouvertes, acceptations pas encore
// vues. Compté par la base (nombre_notifications), avec les droits du compte. Visiteur : 0, sans appel.
export async function lireNotifications(): Promise<number> {
  try {
    const { cookies } = await import("next/headers");
    const reserve = await cookies();
    if (!reserve.getAll().some((c) => c.name.startsWith("sb-"))) return 0;
    await connection();
    const { creerClientServeur } = await import("./supabase/serveur");
    const supabase = await creerClientServeur();
    const { data, error } = await supabase.rpc("nombre_notifications");
    return error || typeof data !== "number" ? 0 : data;
  } catch (e) {
    unstable_rethrow(e);
    return 0;
  }
}
