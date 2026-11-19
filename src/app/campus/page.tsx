import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import CadreAppli from "../../components/CadreAppli";
import { CAMPUS, libelleCampus } from "../../lib/campus";
import { cheminSuite } from "../../lib/connexion";
import { lireMonCampus } from "../../lib/mon-campus";
import { lireSession } from "../../lib/session";
import CarteCampus from "../../components/CarteCampus";
import { choisirCampus } from "./actions";

export const metadata: Metadata = { title: "Mon campus" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const ERREURS: Record<string, string> = {
  choix: "Choisis un des 6 campus.",
  reseau: "Ton campus n’a pas pu être enregistré : vérifie ta connexion, puis réessaie.",
};

// Mon campus (05/11) : choisi à l'inscription ; demandé ici aux comptes créés avant, et pour en changer.
// On ne voit que les annonces de son campus.
export default function Page({ searchParams }: Props) {
  return (
    <CadreAppli titre="Ton campus" sousTitre="Trokéo relie les étudiants de l’ESP d’un même campus. Tu verras les annonces du tien." actif="profil">
      <Suspense fallback={<p role="status" className="text-[15px] text-sur-feuille-doux">Chargement…</p>}>
        <ChoixCampus searchParams={searchParams} />
      </Suspense>
    </CadreAppli>
  );
}

async function ChoixCampus({ searchParams }: Props) {
  const recherche = await searchParams;
  const suite = cheminSuite(recherche.suite);
  const session = await lireSession();
  if (!session) redirect(`/connexion?suite=${encodeURIComponent(`/campus${suite !== "/" ? `?suite=${encodeURIComponent(suite)}` : ""}`)}`);
  const actuel = await lireMonCampus();
  const erreur = typeof recherche.erreur === "string" ? ERREURS[recherche.erreur] : undefined;
  return (
    <form action={choisirCampus} className="flex flex-col gap-6">
      <input type="hidden" name="suite" value={suite} />
      {erreur ? (
        <p role="alert" className="message-erreur">
          {erreur}
        </p>
      ) : null}
      {actuel.statut === "ok" ? (
        <p className="text-[17px]">
          Tu es au campus de <strong>{libelleCampus(actuel.campus)}</strong>. En changeant, tes annonces te suivent sur ton nouveau campus.
        </p>
      ) : (
        <p className="text-[17px]">Une seule question, et tu retrouves les annonces de ton campus.</p>
      )}
      <fieldset className="flex flex-col gap-4">
        <legend className="libelle mb-3">Ton campus ESP</legend>
        <div className="choix-campus">
          {CAMPUS.map((c, i) => (
            <button
              key={c.id}
              type="submit"
              name="campus"
              value={c.id}
              aria-pressed={actuel.statut === "ok" && actuel.campus === c.id}
              className="tuile-campus"
              data-rang={i % 6}
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <CarteCampus campus={c.id} libelle={c.libelle} action={actuel.statut === "ok" && actuel.campus === c.id ? "Ton campus" : "Choisir ce campus"} choisi={actuel.statut === "ok" && actuel.campus === c.id} />
            </button>
          ))}
        </div>
      </fieldset>
    </form>
  );
}
