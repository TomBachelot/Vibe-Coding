import type { Metadata } from "next";
import Link from "next/link";
import CadreAppli from "../../components/CadreAppli";
import { ETAPES } from "../../components/etapes";
import { CAMPUS } from "../../lib/campus";

export const metadata: Metadata = { title: "Comment ça marche" };

// Comment ça marche (07/11) : les 3 étapes, puis les 6 campus de l'ESP. Ouverte depuis le menu du téléphone
// (l'accueil du téléphone tient sur un écran, sans défiler). Page statique : rien à charger.
export default function Page() {
  return (
    <CadreAppli titre="Comment ça marche" sousTitre="Trokéo, l’entraide des étudiants de l’ESP : tu échanges tes talents avec ceux de ton campus, en trois étapes.">
      <div className="flex flex-col gap-12">
        <section aria-labelledby="titre-etapes">
          <h2 id="titre-etapes" className="sr-only">
            Les 3 étapes
          </h2>
          <ol className="etapes-page">
            {ETAPES.map((etape) => (
              <li key={etape.numero} className="etape-page">
                <span aria-hidden="true" className="etape-page-numero">
                  {etape.numero}
                </span>
                <h3 className="etape-page-titre">{etape.titre}</h3>
                <p className="etape-page-texte">{etape.texte}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="titre-campus" className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h2 id="titre-campus" className="titre-annonce text-[30px]">
              6 campus ESP
            </h2>
            <p className="max-w-[60ch] text-sur-feuille-doux">
              Tu choisis ton campus en créant ton compte, et tu vois les annonces des étudiants de ton campus. Sans compte, tu choisis le campus à regarder dans la liste des annonces.
            </p>
          </div>
          {/* Information seulement : les campus ne sont pas cliquables (07/11) */}
          <ul className="choix-campus" aria-label="Campus de l’ESP">
            {CAMPUS.map((c, i) => (
              <li key={c.id} className="tuile-campus tuile-campus-info" data-rang={i}>
                <span className="tuile-campus-nom">{c.libelle}</span>
                <span className="tuile-campus-texte">Campus ESP</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/inscription" className="btn btn-citron">
            Créer mon compte
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14" />
              <path d="m13 6 6 6-6 6" />
            </svg>
          </Link>
          <Link href="/annonces" className="btn btn-contour-feuille">
            Voir les annonces
          </Link>
        </div>
      </div>
    </CadreAppli>
  );
}
