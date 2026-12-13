import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";

// Client Supabase côté serveur (actions, pages), recréé à chaque requête (guide Supabase « Creating a client
// for SSR »). Il n'utilise que l'adresse du projet et la clé publique : la RLS de la base protège les données.
// Les clés secrètes ne sont jamais lues par l'appli.
export async function creerClientServeur() {
  const adresse = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clePublique = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!adresse || !clePublique) throw new Error("Variables Supabase manquantes (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)");
  // Lu au moment de la visite : le client lit la session et l'heure (expiration) dès sa création
  await connection();
  const reserve = await cookies();
  return createServerClient(adresse, clePublique, {
    cookies: {
      getAll() {
        return reserve.getAll();
      },
      setAll(aEcrire) {
        try {
          aEcrire.forEach(({ name, value, options }) => reserve.set(name, value, options));
        } catch {
          // Appelé depuis une page (Server Component) : les cookies n'y sont pas modifiables
        }
      },
    },
  });
}
