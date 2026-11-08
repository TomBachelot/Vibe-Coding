import Link from "next/link";
import { Suspense } from "react";
import BoutonPause from "../components/BoutonPause";
import BoutonTheme from "../components/BoutonTheme";
import Fond3D from "../components/Fond3D";
import { CompteEntete, LienConnexion } from "../components/MenuCompte";
import MenuMobile from "../components/MenuMobile";
import ModaleEtapes from "../components/ModaleEtapes";
import { lireCompte } from "../lib/compte";
import { CampusEcole, TagEcole } from "../components/Ecole";

// Accueil (maquettes design/maquettes/Main et AccueilMobile, et leurs versions …Clair).
// A2 : objets 3D, reflet et bulles animés, bouton pause. A3 : thème clair et bouton soleil/lune.
// A6 : le compte est lu au moment de la visite ; la page s'affiche d'abord avec « Se connecter », puis le prénom.
export default function Home() {
  const compte = lireCompte();
  return (
    <div className="flex flex-1 flex-col md:p-4">
      <div className="carte-accueil plein-ecran flex flex-1 flex-col px-5 pt-[18px] pb-2 md:px-[clamp(18px,3.5vw,44px)] md:pt-[26px] md:pb-3">
        <div aria-hidden="true" className="bulles">
          <span className="bulle bulle-1" />
          <span className="bulle bulle-2" />
        </div>

        <header className="relative z-10 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 max-[359px]:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-4">
          <div className="flex">
            <div className="md:hidden">
              <BoutonPause />
            </div>
            {/* Ordinateur : « Comment ça marche » ouvre les étapes dans une fenêtre (elles ne sont pas sur l'accueil).
                « Annonces » n'est plus ici (05/11, à ta demande) : « Voir les annonces » est au centre.
                « Découvrir » (08/11) mène à l'accueil complet du site (/accueil). */}
            <nav aria-label="Navigation principale" className="hidden flex-wrap gap-3 md:flex">
              <ModaleEtapes />
              <Link href="/accueil" className="pilule-nav">
                Découvrir
              </Link>
            </nav>
          </div>
          <span className="flex items-center gap-2">
            <Link href="/" aria-label="Trokéo, accueil" className="logo lien inline-flex min-h-11 items-center">
              TROKÉO
            </Link>
            {/* Sous 360 px, l'en-tête n'a plus la place : l'étiquette s'efface */}
            <TagEcole className="max-[359px]:hidden" />
          </span>
          {/* Bouton soleil/lune : à gauche de « Se connecter » sur ordinateur, à côté du menu sur téléphone
              (8 px d'écart : l'en-tête tient à 320 px sans toucher le logo) */}
          <div className="flex items-center justify-end gap-2 md:gap-3">
            <BoutonTheme />
            <Suspense fallback={<LienConnexion />}>
              <CompteEntete compte={compte} />
            </Suspense>
            <MenuMobile compte={compte} />
          </div>
        </header>

        {/* Plans de la carte, de l'arrière vers l'avant : mot géant (1), objets 3D (2), textes et boutons (3). */}
        <main className="relative z-[1] flex flex-1 flex-col md:grid md:grid-cols-[minmax(0,1fr)_auto] md:grid-rows-[1fr_auto]">
          {/* Téléphone : le premier écran s'arrête à « J’ai déjà un compte » (hauteur de l'écran moins l'en-tête de 62 px).
              Ordinateur : ce bloc s'efface (display: contents) et la grille range tout sur un seul écran. */}
          <div className="flex flex-col pb-4 max-md:min-h-[calc(100svh-70px)] md:contents">
            <div className="flex flex-1 flex-col justify-center md:col-span-full">
              {/* La 3D couvre ce bloc sur téléphone, et toute la zone principale sur ordinateur. */}
              <div className="relative flex flex-1 flex-col items-center justify-center py-6 md:static md:flex-none md:py-0">
                <Fond3D />
                {/* Téléphone : le mot et l'accroche descendent de 20 px, sous la pièce de troc */}
                <h1 className="halo apparition z-[1] max-md:translate-y-5">
                  <span className="sr-only">Trokéo</span>
                  <span aria-hidden="true" className="mot-geant">
                    TROKÉO
                  </span>
                </h1>
                <p className="accroche apparition apparition-2 relative z-[3] mt-4 max-md:translate-y-5 md:mt-[14px]">Troque tes talents.</p>
              </div>

              <div className="apparition apparition-2 relative z-[3] flex flex-col gap-3 md:mt-[52px] md:flex-row md:flex-wrap md:justify-center md:gap-x-7">
                <Link href="/inscription" className="btn btn-citron">
                  Créer mon compte
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14" />
                    <path d="m13 6 6 6-6 6" />
                  </svg>
                </Link>
                <Link href="/annonces" className="btn btn-contour">
                  Voir les annonces
                </Link>
                <Link href="/connexion" className="lien lien-jaune flex min-h-11 items-center justify-center self-center text-[15px] underline underline-offset-4 md:hidden">
                  J’ai déjà un compte
                </Link>
              </div>
            </div>
          </div>

          {/* Ordinateur : les 6 campus en bas à gauche, sur la même ligne que le bouton pause, sans le toucher */}
          <CampusEcole className="relative z-[3] hidden md:col-start-1 md:row-start-2 md:mt-[22px] md:flex md:self-center" />

          {/* Ordinateur : bouton pause seul, en bas à droite */}
          <div className="relative z-[3] hidden md:col-start-2 md:row-start-2 md:mt-[22px] md:flex md:self-center">
            <BoutonPause />
          </div>
        </main>

        {/* Ordinateur seulement : sur téléphone, l'accueil tient sur un écran ; ces liens sont dans le menu (07/11) */}
        <footer className="pied-carte relative z-[1] hidden text-sur-fond-doux md:mt-[22px] md:flex md:flex-row md:items-center md:justify-between md:pt-1 md:text-sm">
          <span className="py-1">Trokéo — l’entraide des étudiants de l’ESP France</span>
          <span className="flex gap-6">
            <Link href="/mentions-legales" className="lien lien-jaune inline-flex min-h-11 items-center">
              Mentions légales
            </Link>
            <Link href="/confidentialite" className="lien lien-jaune inline-flex min-h-11 items-center">
              Confidentialité
            </Link>
          </span>
        </footer>
      </div>
    </div>
  );
}
