import { creerClientServeur } from "../../lib/supabase/serveur";

export type Demande = {
  id: string;
  annonce: string;
  titre: string;
  categorie: string;
  type: string;
  statut_annonce: string;
  recue: boolean;
  autre: string;
  prenom_autre: string;
  message: string;
  statut: "en_attente" | "acceptee" | "refusee";
  nouvelle: boolean;
  cree_le: string;
  repondue_le: string | null;
};
export const STATUTS: Record<Demande["statut"], string> = { en_attente: "En attente", acceptee: "Acceptée", refusee: "Refusée" };

export type Coordonnees = { email: string; telephone: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Mes demandes (C3), reçues et envoyées : la base ne renvoie que celles dont je suis participant (mes_demandes)
export async function lireMesDemandes(): Promise<Demande[] | null> {
  try {
    const supabase = await creerClientServeur();
    const { data, error } = await supabase.rpc("mes_demandes");
    return error || !data ? null : (data as Demande[]);
  } catch {
    return null;
  }
}

// F3 : messages non lus, par demande (la base compte ceux du compte connecté seulement)
export async function lireMessagesNonLus(): Promise<Map<string, number>> {
  try {
    const supabase = await creerClientServeur();
    const { data } = await supabase.rpc("messages_non_lus");
    return new Map(((data as { demande: string; nombre: number }[] | null) ?? []).map((l) => [l.demande, l.nombre]));
  } catch {
    return new Map();
  }
}

// Une demande : « introuvable » si elle n'existe pas ou si je n'en suis pas participant (Intrus)
export async function lireDemande(id: string): Promise<{ statut: "ok"; demande: Demande } | { statut: "introuvable" } | { statut: "erreur" }> {
  if (!UUID.test(id)) return { statut: "introuvable" };
  try {
    const supabase = await creerClientServeur();
    const { data, error } = await supabase.rpc("mes_demandes").eq("id", id).maybeSingle();
    if (error) return { statut: "erreur" };
    return data ? { statut: "ok", demande: data as Demande } : { statut: "introuvable" };
  } catch {
    return { statut: "erreur" };
  }
}

// Coordonnées de l'autre (C5) : la base ne les renvoie qu'après accord. Avant, aucune requête n'est faite.
export async function lireCoordonnees(personne: string): Promise<Coordonnees | null> {
  try {
    const supabase = await creerClientServeur();
    const { data } = await supabase.from("coordonnees").select("email, telephone").eq("id", personne).maybeSingle();
    return (data as Coordonnees) ?? null;
  } catch {
    return null;
  }
}

// Ouvrir une demande la marque comme vue pour moi (C6 : le badge disparaît)
export async function marquerVue(d: Demande) {
  if (!d.nouvelle) return;
  try {
    const supabase = await creerClientServeur();
    await supabase.from("demandes").update(d.recue ? { vue_par_destinataire: true } : { vue_par_demandeur: true }).eq("id", d.id);
  } catch {
    // Le badge restera jusqu'à la prochaine ouverture
  }
}

export type Invitation = { id: string; annonce: string; vue: boolean; cree_le: string; titre: string | null; categorie: string | null; univers: string | null; ouverte: boolean; prenom_auteur: string };

// G4 : les invitations que j'ai reçues et pas ignorées, avec le prénom de l'auteur (profil public). L'annonce n'est
// lisible que si elle est encore ouverte sur mon campus : sinon, « annonce close ».
export async function lireMesInvitations(moi: string): Promise<Invitation[] | null> {
  try {
    const supabase = await creerClientServeur();
    const { data, error } = await supabase
      .from("invitations")
      .select("id, annonce, vue, cree_le, annonces(titre, categorie, univers, statut), profils!invitations_auteur_fkey(prenom)")
      .eq("invite", moi)
      .eq("ignoree", false)
      .order("cree_le", { ascending: false })
      .limit(100);
    if (error || !data) return null;
    type Ligne = { id: string; annonce: string; vue: boolean; cree_le: string; annonces: { titre: string; categorie: string; univers: string | null; statut: string } | null; profils: { prenom: string } | null };
    return (data as unknown as Ligne[]).map((l) => ({
      id: l.id,
      annonce: l.annonce,
      vue: l.vue,
      cree_le: l.cree_le,
      titre: l.annonces?.titre ?? null,
      categorie: l.annonces?.categorie ?? null,
      univers: l.annonces?.univers ?? null,
      ouverte: l.annonces?.statut === "ouverte",
      prenom_auteur: l.profils?.prenom ?? "Un élève",
    }));
  } catch {
    return null;
  }
}

// H1 : mon avis sur cette demande, s'il existe (chacun ne lit que les avis qu'il a donnés ou reçus)
export async function lireMonAvis(demande: string, moi: string): Promise<{ note: number; commentaire: string | null } | null | "erreur"> {
  try {
    const supabase = await creerClientServeur();
    const { data, error } = await supabase.from("avis").select("note, commentaire").eq("demande", demande).eq("auteur", moi).maybeSingle();
    if (error) return "erreur";
    return (data as { note: number; commentaire: string | null } | null) ?? null;
  } catch {
    return "erreur";
  }
}
