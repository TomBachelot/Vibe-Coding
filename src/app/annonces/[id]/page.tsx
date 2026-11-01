import type { Metadata } from "next";
import { Suspense } from "react";
import CadreAppli from "../../../components/CadreAppli";
import FicheAnnonce from "./FicheAnnonce";

export const metadata: Metadata = { title: "Annonce" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

// Fiche d'une annonce, à son adresse /annonces/<UUID> (B2 ; B3 la complètera), dans le cadre de l'appli.
// Le cadre s'affiche tout de suite, l'annonce est lue au moment de la visite, telle que la RLS la montre.
export default function Page({ params, searchParams }: Props) {
  return (
    <CadreAppli>
      <Suspense
        fallback={
          <div className="fiche-annonce" aria-busy="true">
            <div className="vignette-annonce vignette-fiche squelette" />
            <p role="status" className="text-[15px] text-sur-feuille-doux">
              Chargement de l’annonce…
            </p>
          </div>
        }
      >
        <FicheAnnonce params={params} searchParams={searchParams} />
      </Suspense>
    </CadreAppli>
  );
}
