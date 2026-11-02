"use server";

import { redirect } from "next/navigation";
import { creerClientServeur } from "../../lib/supabase/serveur";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// C4 : accepter ou refuser. La base n'autorise que le destinataire, une seule fois.
export async function repondre(donnees: FormData) {
  const id = String(donnees.get("demande") ?? "");
  const statut = donnees.get("reponse") === "acceptee" ? "acceptee" : "refusee";
  if (!UUID.test(id)) redirect("/demandes");
  let suite = `/demandes/${id}?reponse=${statut}`;
  try {
    const supabase = await creerClientServeur();
    const { data, error } = await supabase.from("demandes").update({ statut }).eq("id", id).select("id");
    if (error || !data?.length) suite = `/demandes/${id}?erreur=reponse`;
  } catch {
    suite = `/demandes/${id}?erreur=reseau`;
  }
  redirect(suite);
}
