import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import CadreAppli from "../../components/CadreAppli";
import ListeAnnonces from "./ListeAnnonces";

export const metadata: Metadata = { title: "Annonces" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Liste des annonces (B3, B4), visible sans compte : le cadre s'affiche tout de suite, les annonces sont lues au
// moment de la visite (squelette de cartes en attendant).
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
      decor={[
        { nom: "appareilPhoto", x: 0.58, y: 0.05, taille: 0.3, angle: 0.3 },
        { nom: "voiture", x: 0.86, y: 0.32, taille: 0.22, angle: -0.4 },
        { nom: "cle", x: 0.78, y: -0.42, taille: 0.18 },
        { nom: "ordinateur", x: 0.36, y: -0.36, taille: 0.2, angle: 0.5 },
      ]}
    >
      <Suspense
        fallback={
          <div aria-busy="true" className="flex flex-col gap-8">
            <p role="status" className="text-[15px] text-sur-feuille-doux">
              Chargement des annonces…
            </p>
            <ul className="grille-annonces" aria-hidden="true">
              {Array.from({ length: 6 }, (_, i) => (
                <li key={i} className="carte-liste squelette-carte" />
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
