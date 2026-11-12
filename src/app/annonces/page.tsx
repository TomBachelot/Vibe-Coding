import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import CadreAppli from "../../components/CadreAppli";
import ListeAnnonces from "./ListeAnnonces";

export const metadata: Metadata = { title: "Annonces" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Liste des annonces (B3, B4), visible sans compte : le cadre s'affiche tout de suite, les annonces sont lues au
// moment de la visite (squelette des lignes en attendant). Épurée le 12/11 : sans objets 3D dans le bandeau.
export default function Page({ searchParams }: Props) {
  return (
    <CadreAppli
      titre="Annonces"
      sousTitre="Ce que le campus propose et cherche en ce moment. Un talent te parle ? Demande le contact."
      actif="annonces"
      action={
        <Link href="/annonces/publier" className="btn btn-citron">
          Publier une annonce
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </Link>
      }
    >
      <Suspense
        fallback={
          <div aria-busy="true" className="flex flex-col gap-8">
            <p role="status" className="text-[15px] text-sur-feuille-doux">
              Chargement des annonces…
            </p>
            <ul className="volet-liste volet-squelette" aria-hidden="true">
              {Array.from({ length: 6 }, (_, i) => (
                <li key={i} className="squelette-carte squelette-ligne" />
              ))}
            </ul>
          </div>
        }
      >
        <ListeAnnonces searchParams={searchParams} />
      </Suspense>
    </CadreAppli>
  );
}
