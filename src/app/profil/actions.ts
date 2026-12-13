"use server";

import { redirect } from "next/navigation";
import { retirerPhotosDesAnnonces } from "../../lib/photos-serveur";
import { creerClientServeur } from "../../lib/supabase/serveur";
import { validerTelephone } from "../../lib/telephone";

export type EtatProfil = { statut: "repos" | "ok" | "erreur"; message?: string; telephone?: string };
const MESSAGE_RESEAU = "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.";

// C1 : mon téléphone (facultatif). La base applique la même règle ; la RLS n'autorise que moi.
export async function enregistrerTelephone(_p: EtatProfil, donnees: FormData): Promise<EtatProfil> {
  const saisi = String(donnees.get("telephone") ?? "");
  const { valeur, erreur } = validerTelephone(saisi);
  if (erreur) return { statut: "erreur", message: erreur, telephone: saisi };
  try {
    const supabase = await creerClientServeur();
    const { data: session } = await supabase.auth.getClaims();
    const moi = session?.claims?.sub;
    if (!moi) return { statut: "erreur", message: "Ta session a expiré : reconnecte-toi, puis réessaie.", telephone: saisi };
    const { error } = await supabase.from("coordonnees").update({ telephone: valeur }).eq("id", moi);
    if (error) return { statut: "erreur", message: "Ce numéro est refusé : indique un mobile en 06, 07 ou +33.", telephone: saisi };
    return { statut: "ok", message: valeur ? "Téléphone enregistré." : "Téléphone retiré.", telephone: valeur ?? "" };
  } catch {
    return { statut: "erreur", message: MESSAGE_RESEAU, telephone: saisi };
  }
}

// C1 : apparaître dans les suggestions (palier 3)
export async function enregistrerSuggestions(donnees: FormData) {
  const suggestions = donnees.get("suggestions") === "oui";
  try {
    const supabase = await creerClientServeur();
    const { data: session } = await supabase.auth.getClaims();
    const moi = session?.claims?.sub;
    if (moi) await supabase.from("preferences").update({ suggestions }).eq("id", moi);
  } catch {
    redirect("/profil?erreur=reseau");
  }
  redirect("/profil?preferences=ok");
}

// C7 : supprimer mon compte. Il faut taper SUPPRIMER ; la base efface le compte et tout ce qui en dépend, puis la
// session est fermée. Aucune reconnexion n'est possible ensuite.
export async function supprimerCompte(donnees: FormData) {
  if (String(donnees.get("confirmation") ?? "").trim().toUpperCase() !== "SUPPRIMER") redirect("/profil?erreur=confirmation#supprimer");
  let ok = false;
  try {
    const supabase = await creerClientServeur();
    // Les photos de mes annonces d'abord (G6) : le stockage ne les efface pas tout seul
    const { data: session } = await supabase.auth.getClaims();
    const { data: miennes } = session?.claims?.sub ? await supabase.from("annonces").select("id").eq("auteur", session.claims.sub) : { data: [] };
    await retirerPhotosDesAnnonces(supabase, ((miennes as { id: string }[] | null) ?? []).map((a) => a.id));
    const { error } = await supabase.rpc("supprimer_mon_compte");
    if (!error) {
      ok = true;
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    }
  } catch {
    ok = false;
  }
  redirect(ok ? "/au-revoir" : "/profil?erreur=suppression#supprimer");
}
