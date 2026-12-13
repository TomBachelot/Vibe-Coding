"use server";

import { consommerIA } from "../../../lib/ia/limites";
import { suggerer, trierParCategorie, type Candidat, type Suggestion } from "../../../lib/ia/suggestion";
import { creerClientServeur } from "../../../lib/supabase/serveur";

export type EtatSuggestions = { statut: "repos" | "ok" | "secours" | "vide" | "erreur"; suggestions: Suggestion[]; invites: string[]; message?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RESEAU = "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.";
const MESSAGES = {
  limite: "Tu as utilisé tes 20 suggestions du jour : voici les profils triés par univers, sans l’IA.",
  panne: "L’IA ne répond pas : voici les profils triés par univers, sans l’IA.",
  delai: "L’IA a mis trop de temps : voici les profils triés par univers, sans l’IA.",
};

// G1-G3 : au clic de l'auteur, la base présélectionne (candidats_suggestion), puis l'IA classe 5 personnes au plus,
// si la limite du jour le permet. IA en panne, trop lente ou limite atteinte : la liste triée par univers s'affiche
// quand même. Rien n'est envoyé à personne : inviter est un autre clic.
export async function chercherSuggestions(_p: EtatSuggestions, donnees: FormData): Promise<EtatSuggestions> {
  const annonce = String(donnees.get("annonce") ?? "");
  const vide: EtatSuggestions = { statut: "erreur", suggestions: [], invites: [] };
  if (!UUID.test(annonce)) return { ...vide, message: "Cette annonce est introuvable." };
  try {
    const supabase = await creerClientServeur();
    const [{ data: a }, { data: candidats, error }, { data: deja }] = await Promise.all([
      supabase.from("annonces").select("titre, description, categorie, univers").eq("id", annonce).maybeSingle(),
      supabase.rpc("candidats_suggestion", { annonce_id: annonce }),
      supabase.from("invitations").select("invite").eq("annonce", annonce),
    ]);
    if (error || !a) return { ...vide, message: error?.code === "23514" ? "Les suggestions sont réservées à une annonce « Besoin » ouverte." : RESEAU };
    const invites = ((deja as { invite: string }[] | null) ?? []).map((d) => d.invite);
    const liste = (candidats as Candidat[] | null) ?? [];
    if (!liste.length) return { statut: "vide", suggestions: [], invites };

    const accord = await consommerIA(supabase, "suggestion");
    if (accord !== "ok") return { statut: "secours", suggestions: trierParCategorie(a, liste), invites, message: accord === "limite" ? MESSAGES.limite : MESSAGES.panne };
    const r = await suggerer(a, liste);
    if (!r.ok) return { statut: "secours", suggestions: r.suggestions, invites, message: MESSAGES[r.erreur] };
    return r.suggestions.length ? { statut: "ok", suggestions: r.suggestions, invites } : { statut: "secours", suggestions: trierParCategorie(a, liste), invites, message: MESSAGES.panne };
  } catch {
    return { ...vide, message: RESEAU };
  }
}

// G4 : inviter une personne présélectionnée. La base vérifie tout (mon annonce, présélectionnée, une seule fois).
export async function inviterPersonne(annonce: string, invite: string): Promise<{ ok: true } | { ok: false; erreur: string }> {
  if (!UUID.test(annonce) || !UUID.test(invite)) return { ok: false, erreur: "Invitation impossible." };
  try {
    const supabase = await creerClientServeur();
    const { error } = await supabase.from("invitations").insert({ annonce, invite });
    if (!error) return { ok: true };
    if (error.code === "23505") return { ok: true };
    if (/20 personnes/.test(error.message)) return { ok: false, erreur: "Tu as déjà invité 20 personnes sur cette annonce." };
    return { ok: false, erreur: "Cette invitation n’a pas pu partir. Réessaie dans un instant." };
  } catch {
    return { ok: false, erreur: RESEAU };
  }
}
