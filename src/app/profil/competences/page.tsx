import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import CadreAppli from "../../../components/CadreAppli";
import { iaConfiguree } from "../../../lib/ia/claude";
import { resteIA } from "../../../lib/ia/limites";
import { lireSession } from "../../../lib/session";
import { creerClientServeur } from "../../../lib/supabase/serveur";
import { analyserMonCv, enregistrerCompetences } from "./actions";
import EditeurCompetences from "./EditeurCompetences";

export const metadata: Metadata = { title: "Mes compétences" };
// L'analyse du CV par l'IA peut prendre jusqu'à 20 s : la fonction du serveur a un peu plus
export const maxDuration = 30;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// D1-D3 : « Tes compétences », juste après l'activation du compte (?bienvenue=1), puis depuis le profil et
// l'accueil. Depuis le CV (l'IA propose, on relit, on valide) ou à la main ; « Passer » ne change rien.
export default function Page({ searchParams }: Props) {
  return (
    <CadreAppli titre="Tes compétences" sousTitre="Ce que tu sais faire, visible sur ton profil public. Depuis ton CV ou à la main : c’est toi qui valides." actif="profil">
      <Suspense
        fallback={
          <p role="status" className="text-[15px] text-sur-feuille-doux">
            Chargement de tes compétences…
          </p>
        }
      >
        <Contenu searchParams={searchParams} />
      </Suspense>
    </CadreAppli>
  );
}

async function Contenu({ searchParams }: Props) {
  const session = await lireSession();
  if (!session) redirect(`/connexion?suite=${encodeURIComponent("/profil/competences")}`);
  const recherche = await searchParams;
  const bienvenue = recherche.bienvenue === "1";
  const ia = iaConfiguree();

  let competences: string[] | null = null;
  let reste: number | null = null;
  try {
    const supabase = await creerClientServeur();
    const { data, error } = await supabase.from("profils").select("competences").eq("id", session.id).maybeSingle();
    if (!error && data) competences = ((data as { competences?: unknown }).competences as string[] | undefined) ?? [];
    if (ia) reste = await resteIA(supabase, "cv");
  } catch {
    competences = null;
  }
  if (competences === null) {
    return (
      <p role="alert" className="message-erreur">
        Impossible de charger tes compétences : vérifie ta connexion, puis recharge la page.
      </p>
    );
  }

  return (
    <EditeurCompetences
      initiales={competences}
      iaDisponible={ia}
      reste={reste}
      bienvenue={bienvenue}
      prenom={session.prenom}
      analyser={analyserMonCv}
      enregistrer={enregistrerCompetences}
    />
  );
}
