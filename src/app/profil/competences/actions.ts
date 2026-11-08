"use server";

import { redirect } from "next/navigation";
import { validerCompetences, type EtatCompetences, type EtatCv } from "../../../lib/competences";
import { cheminSuite } from "../../../lib/connexion";
import { MESSAGES_CV, MESSAGES_CV_IA, erreurFichierCv, estUnPdf } from "../../../lib/cv";
import { iaConfiguree } from "../../../lib/ia/claude";
import { analyserCv } from "../../../lib/ia/cv";
import { consommerIA, resteIA } from "../../../lib/ia/limites";
import { creerClientServeur } from "../../../lib/supabase/serveur";

type ErreurBase = { code?: string; message?: string; name?: string; status?: number };
const estCoupure = (e: ErreurBase | null | undefined) => Boolean(e && (e.name === "AuthRetryableFetchError" || e.status === 0));

// D2-D3 : analyse du CV par l'IA. L'ordre compte : fichier vérifié (taille, vrai PDF) et compte connecté avant
// toute chose ; puis la base dit si la limite du jour le permet ; alors seulement l'IA est appelée. Le PDF reste
// en mémoire le temps de l'analyse : il n'est jamais enregistré, ni sur le serveur, ni dans la base.
export async function analyserMonCv(_precedent: EtatCv, donnees: FormData): Promise<EtatCv> {
  const brut = donnees.get("cv");
  const fichier = brut instanceof File ? brut : null;
  const erreurFichier = erreurFichierCv(fichier);
  if (erreurFichier || !fichier) return { statut: "erreur", message: erreurFichier ?? MESSAGES_CV.absent };
  if (!iaConfiguree()) return { statut: "erreur", message: MESSAGES_CV_IA.indisponible };

  try {
    const supabase = await creerClientServeur();
    const { data: session, error: erreurSession } = await supabase.auth.getClaims();
    if (estCoupure(erreurSession as ErreurBase | null)) return { statut: "erreur", message: MESSAGES_CV_IA.reseau };
    if (!session?.claims?.sub) return { statut: "erreur", message: MESSAGES_CV_IA.connexion };

    const octets = new Uint8Array(await fichier.arrayBuffer());
    if (!estUnPdf(octets)) return { statut: "erreur", message: MESSAGES_CV.format };

    const accord = await consommerIA(supabase, "cv");
    if (accord === "erreur") return { statut: "erreur", message: MESSAGES_CV_IA.reseau };
    if (accord === "limite") return { statut: "erreur", message: MESSAGES_CV_IA.limite, reste: 0 };

    const analyse = await analyserCv(octets);
    const reste = await resteIA(supabase, "cv");
    if (!analyse.ok) return { statut: "erreur", message: analyse.erreur === "delai" ? MESSAGES_CV_IA.delai : MESSAGES_CV_IA.panne, reste };
    if (analyse.competences.length === 0) return { statut: "erreur", message: MESSAGES_CV_IA.vide, reste };
    return { statut: "propose", competences: analyse.competences, reste };
  } catch {
    return { statut: "erreur", message: MESSAGES_CV_IA.reseau };
  }
}

// D1 : enregistrer ses compétences (après relecture, au clic sur « Valider »). La liste est revérifiée ici, puis
// par la base, qui n'autorise chacun qu'à modifier ses propres compétences (règle d'or 2, RLS).
export async function enregistrerCompetences(_precedent: EtatCompetences, donnees: FormData): Promise<EtatCompetences> {
  const { valeurs, erreur } = validerCompetences(donnees.getAll("competence"));
  if (erreur) return { statut: "saisie", erreur };

  try {
    const supabase = await creerClientServeur();
    const { data: session, error: erreurSession } = await supabase.auth.getClaims();
    if (estCoupure(erreurSession as ErreurBase | null)) return { statut: "saisie", erreur: MESSAGES_CV_IA.reseau };
    const moi = session?.claims?.sub;
    if (!moi) return { statut: "saisie", erreur: "Ta session a expiré : reconnecte-toi, puis valide à nouveau." };
    const { data, error } = await supabase.from("profils").update({ competences: valeurs }).eq("id", moi).select("id");
    if (error) {
      const e = error as ErreurBase;
      if (e.code === "23514") return { statut: "saisie", erreur: "Une compétence ne respecte pas les règles (40 caractères, aucune coordonnée, pas de doublon)." };
      if (!e.code && /fetch|network/i.test(e.message ?? "")) return { statut: "saisie", erreur: MESSAGES_CV_IA.reseau };
      return { statut: "saisie", erreur: "Une erreur est survenue. Réessaie dans un instant." };
    }
    if (!data?.length) return { statut: "saisie", erreur: "Ton profil est introuvable : reconnecte-toi, puis réessaie." };
  } catch {
    return { statut: "saisie", erreur: MESSAGES_CV_IA.reseau };
  }
  // Hors du try : la redirection de Next passe par une exception. Retour à la page d'origine (jamais un autre site).
  const suite = cheminSuite(donnees.get("suite") || "/profil");
  redirect(suite === "/profil" ? "/profil?competences=ok" : suite);
}
