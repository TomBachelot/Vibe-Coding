import { NextResponse } from "next/server";
import { creerClientServeur } from "../../../lib/supabase/serveur";

// Déconnexion (A6) : seulement par un envoi (POST) venu du site lui-même. Un lien ouvert ou préchargé, ou un
// formulaire posé sur un autre site, ne ferme jamais la session.
export async function POST(requete: Request) {
  const adresse = new URL(requete.url);
  const origine = requete.headers.get("origin");
  if (origine && origine !== adresse.origin) return new NextResponse(null, { status: 403 });
  try {
    const supabase = await creerClientServeur();
    await supabase.auth.signOut();
  } catch {
    // Supabase injoignable : les cookies de session sont effacés quand même par le client, retour à l'accueil
  }
  // 303 : le navigateur charge l'accueil normalement (GET), sans renvoyer le formulaire
  return NextResponse.redirect(new URL("/", adresse), 303);
}
