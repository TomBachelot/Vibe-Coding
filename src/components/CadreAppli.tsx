import Link from "next/link";
import { Suspense } from "react";
import { lireCompte } from "../lib/compte";
import BoutonTheme from "./BoutonTheme";
import { CompteEntete, CompteMenuMobile, LienConnexion } from "./MenuCompte";
import Objets3D from "./Objets3D";
import type { ObjetPlace } from "./objets-noms";

type Props = {
  titre?: string;
  sousTitre?: string;
  // Page active dans la navigation (aria-current)
  actif?: "annonces" | "publier";
  // Objets 3D qui flottent dans le bandeau vert (ordinateur et tablette)
  decor?: ObjetPlace[];
  children: React.ReactNode;
};

// Cadre des écrans de l'appli (maquette Annonces) : un bandeau vert en verre sur toute la largeur (en-tête, grand
// titre, objets 3D), puis la feuille du contenu, qui le recouvre en arrondi. Pleine largeur sur ordinateur.
export default function CadreAppli({ titre, sousTitre, actif, decor, children }: Props) {
  const compte = lireCompte();
  const lien = (cle: Props["actif"], href: string, texte: string) => (
    <Link href={href} aria-current={actif === cle ? "page" : undefined} className="lien-appli">
      {texte}
    </Link>
  );
  return (
    <div className="cadre-appli">
      <div className="bandeau-appli">
        {decor ? <Objets3D objets={decor} className="decor-bandeau" media="(min-width: 48rem)" /> : null}
        <header className="entete-appli conteneur-appli">
          <Link href="/" aria-label="Trokéo, accueil" className="logo lien inline-flex min-h-11 items-center">
            TROKÉO
          </Link>
          <nav aria-label="Navigation principale" className="nav-appli">
            {lien("annonces", "/annonces", "Annonces")}
            {lien("publier", "/annonces/publier", "Publier une annonce")}
          </nav>
          <div className="flex items-center justify-end gap-2 md:gap-3">
            <BoutonTheme />
            <Suspense fallback={<LienConnexion />}>
              <CompteEntete compte={compte} />
            </Suspense>
            <details className="menu-mobile relative md:hidden">
              <summary className="btn-rond">
                <span className="sr-only">Menu</span>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 8h16" />
                  <path d="M4 16h16" />
                </svg>
              </summary>
              <nav aria-label="Navigation principale" className="menu-panneau">
                <Link href="/">Accueil</Link>
                <Link href="/annonces">Annonces</Link>
                <Link href="/annonces/publier">Publier une annonce</Link>
                <Suspense fallback={<Link href="/connexion">Se connecter</Link>}>
                  <CompteMenuMobile compte={compte} />
                </Suspense>
              </nav>
            </details>
          </div>
        </header>
        {titre ? (
          <div className="bandeau-titre conteneur-appli">
            <h1 className="titre-appli apparition">{titre}</h1>
            {sousTitre ? <p className="sous-titre-appli apparition apparition-2">{sousTitre}</p> : null}
          </div>
        ) : null}
      </div>
      <main className="feuille feuille-appli">
        <div className="conteneur-appli">{children}</div>
      </main>
    </div>
  );
}
