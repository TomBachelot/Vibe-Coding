"use server";

import { redirect } from "next/navigation";
import { creerClientServeur } from "../../lib/supabase/serveur";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// G4 : ignorer une invitation reçue. Elle disparaît de ma liste ; l'auteur n'en est pas prévenu. La base n'autorise
// que l'invité, et une invitation ignorée le reste.
export async function ignorerInvitation(donnees: FormData) {
  const id = String(donnees.get("invitation") ?? "");
  if (!UUID.test(id)) redirect("/demandes?vue=invitations");
  let suite = "/demandes?vue=invitations&ignoree=1";
  try {
    const supabase = await creerClientServeur();
    const { data, error } = await supabase.from("invitations").update({ vue: true, ignoree: true }).eq("id", id).select("id");
    if (error || !data?.length) suite = "/demandes?vue=invitations&erreur=1";
  } catch {
    suite = "/demandes?vue=invitations&erreur=1";
  }
  redirect(suite);
}
