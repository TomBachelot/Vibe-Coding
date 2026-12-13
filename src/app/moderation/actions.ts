"use server";

import { redirect } from "next/navigation";
import { creerClientServeur } from "../../lib/supabase/serveur";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DECISIONS = ["retablir", "masquer", "supprimer"] as const;

// F6 : la décision du modérateur. La base refuse tout autre compte (moderer_annonce) : l'écran n'est qu'un confort.
export async function moderer(donnees: FormData) {
  const annonce = String(donnees.get("annonce") ?? "");
  const decision = String(donnees.get("decision") ?? "");
  if (!UUID.test(annonce) || !DECISIONS.includes(decision as (typeof DECISIONS)[number])) redirect("/moderation?erreur=decision");
  let suite = `/moderation?fait=${decision}`;
  try {
    const supabase = await creerClientServeur();
    const { error } = await supabase.rpc("moderer_annonce", { annonce_id: annonce, decision });
    if (error) suite = `/moderation?erreur=${/en double/.test(error.message) ? "doublon" : /annonces ouvertes/.test(error.message) ? "limite" : "refus"}`;
  } catch {
    suite = "/moderation?erreur=reseau";
  }
  redirect(suite);
}
