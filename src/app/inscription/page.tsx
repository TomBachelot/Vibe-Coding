import type { Metadata } from "next";
import Link from "next/link";
import BoutonTheme from "../../components/BoutonTheme";
import { ETAPES } from "../../components/etapes";
import Objets3D from "../../components/Objets3D";
import type { ObjetPlace } from "../../components/objets-noms";
import FormulaireInscription from "./FormulaireInscription";
import { sInscrire } from "./actions";
import { SignatureEcole, TagEcole } from "../../components/Ecole";

export const metadata: Metadata = { title: "Inscription" };

// Décor de l'ordinateur : un objet dans chaque coin et deux au milieu, loin du logo, du texte et de la feuille
const DECOR: ObjetPlace[] = [
  { nom: "piece", x: -0.9, y: -0.72, taille: 0.13 },
  { nom: "voiture", x: -0.86, y: 0.5, taille: 0.1, angle: 0.5 },
  { nom: "appareilPhoto", x: -0.04, y: -0.8, taille: 0.1, angle: 0.4 },
  { nom: "cle", x: 0.02, y: 0.76, taille: 0.08, angle: -0.3 },
  { nom: "bulle", x: 0.93, y: 0.62, taille: 0.09, angle: -0.2 },
  { nom: "ordinateur", x: 0.92, y: -0.64, taille: 0.11, angle: -0.5 },
];

// Inscription (A4) : toute la page, sans défilement. Téléphone : la feuille descend jusqu'en bas, 16 px sous
// l'en-tête. Ordinateur : une seule scène verte en verre sur toute la largeur, le rappel de Trokéo à gauche,
// le formulaire sur une feuille posée à droite, et les objets 3D qui flottent autour.
export default function Page() {
  return (
    <div className="scene-compte relative flex min-h-svh flex-1 flex-col md:flex-row md:items-center md:justify-center md:gap-[clamp(32px,6vw,120px)] md:px-[clamp(28px,5vw,96px)] md:pt-[clamp(84px,12svh,120px)] md:pb-[clamp(28px,6svh,72px)]">
      {/* Ordinateur : objets 3D qui flottent autour de la feuille (décor, jamais chargé sur téléphone) */}
      <Objets3D objets={DECOR} className="decor-compte" media="(min-width: 48rem)" />
      {/* Un seul en-tête : logo au-dessus du panneau vert, bouton soleil/lune au-dessus de la feuille (ordinateur) */}
      <header className="entete-inscription grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-5 pt-[clamp(2px,calc(2svh-8px),8px)] pb-4 md:pointer-events-none md:absolute md:inset-x-0 md:top-0 md:z-10 md:flex md:justify-between md:px-[clamp(28px,4vw,64px)] md:pt-[clamp(12px,3svh,32px)]">
        <span aria-hidden="true" className="md:hidden" />
        <span className="pointer-events-auto flex items-center gap-2">
          <Link href="/" aria-label="Trokéo, accueil" className="logo lien inline-flex min-h-11 items-center">
            TROKÉO
          </Link>
          <TagEcole />
        </span>
        <div className="pointer-events-auto flex justify-end">
          <BoutonTheme />
        </div>
      </header>

      <main className="feuille feuille-compte flex flex-1 flex-col rounded-b-none px-[22px] pt-[clamp(12px,2.5svh,28px)] pb-[clamp(4px,calc(4svh-18px),24px)] md:order-2 md:w-[min(480px,100%)] md:rounded-b-[var(--radius-feuille)] md:flex-none md:items-center md:justify-center md:px-10 md:py-[clamp(24px,4svh,44px)]">
        <div className="flex w-full flex-1 flex-col md:block md:max-w-[440px] md:flex-none">
          <FormulaireInscription action={sInscrire} />
        </div>
      </main>

      {/* Ordinateur seulement : le rappel de l'accueil (texte, rien à cliquer), posé sur la scène verte */}
      <aside className="panneau-inscription hidden md:order-1 md:flex md:max-w-[560px] md:flex-1 md:flex-col md:items-center md:justify-center md:gap-[2svh]">
        <SignatureEcole />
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
