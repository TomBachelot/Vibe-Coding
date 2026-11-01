import type { Metadata } from "next";
import { Suspense } from "react";
import EcranCompte from "../../../components/EcranCompte";
import FicheAnnonce from "./FicheAnnonce";

export const metadata: Metadata = { title: "Annonce" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

// Fiche d'une annonce, à son adresse /annonces/<UUID> (B2 ; B3 la complètera). Le cadre s'affiche tout de suite,
// l'annonce est lue au moment de la visite, telle que la RLS la montre à ce visiteur.
export default function Page({ params, searchParams }: Props) {
  return (
    <EcranCompte>
      <Suspense
        fallback={
          <p role="status" className="text-[15px] text-sur-feuille-doux">
            Chargement de l’annonce…
          </p>
        }
      >
        <FicheAnnonce params={params} searchParams={searchParams} />
      </Suspense>
    </EcranCompte>
  );
}
