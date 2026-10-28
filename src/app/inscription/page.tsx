import type { Metadata } from "next";
import Link from "next/link";
import BoutonTheme from "../../components/BoutonTheme";
import { ETAPES } from "../../components/etapes";
import FormulaireInscription from "./FormulaireInscription";
import { sInscrire } from "./actions";

export const metadata: Metadata = { title: "Inscription" };

// Inscription (A4) : toute la page, sans défilement. Téléphone : la feuille descend jusqu'en bas, 16 px sous
// l'en-tête. Ordinateur : écran partagé, panneau vert de l'accueil à gauche, formulaire à droite.
export default function Page() {
  return (
    <div className="relative flex min-h-svh flex-1 flex-col md:grid md:grid-cols-2">
      {/* Un seul en-tête : logo au-dessus du panneau vert, bouton soleil/lune au-dessus de la feuille (ordinateur) */}
      <header className="entete-inscription grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-5 pt-[clamp(2px,calc(2svh-8px),8px)] pb-4 md:pointer-events-none md:absolute md:inset-x-0 md:top-0 md:z-10 md:flex md:justify-between md:px-[clamp(28px,4vw,64px)] md:pt-[clamp(12px,3svh,32px)]">
        <span aria-hidden="true" className="md:hidden" />
        <Link href="/" aria-label="Trokéo, accueil" className="logo lien pointer-events-auto inline-flex min-h-11 items-center">
          TROKÉO
        </Link>
        <div className="pointer-events-auto flex justify-end">
          <BoutonTheme />
        </div>
      </header>

      <main className="feuille flex flex-1 flex-col rounded-b-none px-[22px] pt-[clamp(12px,2.5svh,28px)] pb-[clamp(4px,calc(4svh-18px),24px)] md:col-start-2 md:row-start-1 md:items-center md:justify-center md:rounded-none md:px-8 md:shadow-none md:pt-[clamp(64px,10svh,96px)] md:pb-[clamp(20px,6svh,96px)]">
        <div className="flex w-full flex-1 flex-col md:block md:max-w-[440px] md:flex-none">
          <FormulaireInscription action={sInscrire} />
        </div>
      </main>

      {/* Ordinateur seulement : le rappel de l'accueil (décor et texte, rien à cliquer) */}
      <aside className="carte-accueil panneau-inscription hidden md:col-start-1 md:row-start-1 md:flex md:flex-col md:items-center md:justify-center md:gap-[2svh] md:rounded-none md:px-[clamp(28px,4vw,64px)] md:py-[clamp(64px,10svh,96px)] md:shadow-none">
        <div className="halo">
          <span aria-hidden="true" className="mot-geant mot-panneau">
            TROKÉO
          </span>
        </div>
        <p className="accroche">Troque tes talents.</p>
        <ol aria-label="Comment ça marche" className="mt-[2svh] flex flex-col gap-3 text-[16px]">
          {ETAPES.map((etape) => (
            <li key={etape.numero} className="flex">
              <span aria-hidden="true" className="etape-numero">
                {etape.numero}
              </span>
              <span>
                <strong>{etape.titre}</strong> · <span className="text-sur-fond-doux">{etape.texte}</span>
              </span>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
