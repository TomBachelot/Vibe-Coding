import Link from "next/link";
import MenuMobile from "../components/MenuMobile";

// Accueil, thème sombre (maquettes design/maquettes/Main et AccueilMobile).
// La 3D, le reflet animé et le bouton pause arrivent en A2, le thème clair en A3.
export default function Home() {
  return (
    <div className="flex flex-1 flex-col md:p-4">
      <div className="carte-accueil plein-ecran flex flex-1 flex-col px-5 pt-[18px] pb-2 md:px-[clamp(18px,3.5vw,44px)] md:pt-[26px] md:pb-3">
        <header className="relative z-10 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 md:gap-4">
          <div>
            <nav aria-label="Navigation principale" className="hidden flex-wrap gap-6 md:flex">
              <Link href="/annonces" className="lien inline-flex min-h-11 items-center text-base">
                Annonces
              </Link>
              <a href="#comment-ca-marche" className="lien inline-flex min-h-11 items-center text-base">
                Comment ça marche
              </a>
            </nav>
          </div>
          <Link href="/" aria-label="Trokéo, accueil" className="logo lien inline-flex min-h-11 items-center">
            TROKÉO
          </Link>
          <div className="flex items-center justify-end gap-3">
            <Link href="/connexion" className="btn btn-contour btn-petit hidden md:inline-flex">
              Se connecter
            </Link>
            <MenuMobile />
          </div>
        </header>

        <main className="relative z-[1] flex flex-1 flex-col md:grid md:grid-cols-[minmax(0,1fr)_auto] md:grid-rows-[1fr_auto] md:gap-x-4">
          {/* Téléphone : le premier écran s'arrête à la pastille (hauteur de l'écran moins l'en-tête de 62 px).
              Ordinateur : ce bloc s'efface (display: contents) et la grille range tout sur un seul écran. */}
          <div className="flex flex-col max-md:min-h-[calc(100svh-62px)] md:contents">
            <div className="flex flex-1 flex-col justify-center md:col-span-2">
              <div className="flex flex-1 flex-col items-center justify-center py-6 md:flex-none md:py-0">
                <h1 className="halo apparition">
                  <span className="sr-only">Trokéo</span>
                  <span aria-hidden="true" className="mot-geant">
                    TROKÉO
                  </span>
                </h1>
                <p className="accroche apparition apparition-2 mt-4 md:mt-[14px]">Troque tes talents.</p>
              </div>

              <div className="apparition apparition-2 flex flex-col gap-3 md:mt-[52px] md:flex-row md:flex-wrap md:justify-center">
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
                <Link href="/connexion" className="lien flex min-h-11 items-center justify-center text-[15px] underline underline-offset-4 md:hidden">
                  J’ai déjà un compte
                </Link>
              </div>
            </div>

            <p className="pastille apparition apparition-3 mt-4 mb-6 flex items-center gap-2 self-center text-[13px] md:mt-[22px] md:mb-0 md:text-[15px]">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-[14px] md:size-[18px]">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              Coordonnées cachées jusqu’à ton accord
            </p>
          </div>

          {/* Téléphone : sous le premier écran. Ordinateur : en bas à droite, sans les phrases. */}
          <section aria-labelledby="titre-etapes" className="apparition apparition-3 pt-10 md:mt-[22px] md:self-center md:pt-0">
            <h2 id="titre-etapes" className="titre-section md:sr-only">
              Comment ça marche
            </h2>
            <ol id="comment-ca-marche" aria-label="Comment ça marche" className="etapes-liste scroll-mt-16 text-[15px] md:flex md:scroll-mt-6 md:gap-[22px]">
              <li>
                <span aria-hidden="true" className="etape-numero">01</span>
                <span className="etape-corps">
                  <span className="etape-titre">Publie</span>
                  <span className="etape-texte md:hidden">Ce que tu sais faire, ou ce que tu cherches.</span>
                </span>
              </li>
              <li>
                <span aria-hidden="true" className="etape-numero">02</span>
                <span className="etape-corps">
                  <span className="etape-titre">Demande</span>
                  <span className="etape-texte md:hidden">Demande le contact sur une annonce qui t’intéresse.</span>
                </span>
              </li>
              <li>
                <span aria-hidden="true" className="etape-numero">03</span>
                <span className="etape-corps">
                  <span className="etape-titre">Échange</span>
                  <span className="etape-texte md:hidden">Après accord, chacun voit les coordonnées de l’autre.</span>
                </span>
              </li>
            </ol>
          </section>
        </main>

        <footer className="pied-carte relative z-[1] mt-10 flex flex-col items-center pt-4 text-[13px] text-sur-fond-doux md:mt-[22px] md:flex-row md:justify-between md:pt-1 md:text-sm">
          <span className="py-1">Trokéo — l’entraide du campus</span>
          <span className="flex gap-6">
            <Link href="/mentions-legales" className="lien inline-flex min-h-11 items-center">
              Mentions légales
            </Link>
            <Link href="/confidentialite" className="lien inline-flex min-h-11 items-center">
              Confidentialité
            </Link>
          </span>
        </footer>
      </div>
    </div>
  );
}
