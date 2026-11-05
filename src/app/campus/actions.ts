"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { lireCampus } from "../../lib/campus";
import { cheminSuite } from "../../lib/connexion";
import { creerClientServeur } from "../../lib/supabase/serveur";

// Choisir ou changer mon campus (05/11). La base n'accepte que les 6 campus et ne laisse chacun modifier que ses
// propres préférences (RLS) ; mes annonces suivent mon campus. Marche sans JavaScript (simple formulaire).
export async function choisirCampus(donnees: FormData) {
  const suite = cheminSuite(donnees.get("suite"));
  const retour = (erreur: string) => `/campus?erreur=${erreur}&suite=${encodeURIComponent(suite)}`;
  const campus = lireCampus(donnees.get("campus"));
  if (!campus) redirect(retour("choix"));
  let ok = false;
  try {
    const supabase = await creerClientServeur();
    const { data: session } = await supabase.auth.getClaims();
    const moi = session?.claims?.sub;
    if (!moi) redirect(`/connexion?suite=${encodeURIComponent("/campus")}`);
    const { data, error } = await supabase.from("preferences").update({ campus }).eq("id", moi).select("id");
    ok = !error && Array.isArray(data) && data.length === 1;
  } catch (e) {
    unstable_rethrow(e);
    ok = false;
  }
  if (!ok) redirect(retour("reseau"));
  redirect(suite === "/" ? "/annonces" : suite);
}
