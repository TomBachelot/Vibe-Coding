import Link from "next/link";
import { Suspense, ViewTransition } from "react";
import { lireCompte } from "../lib/compte";
import BoutonTheme from "./BoutonTheme";
import { CompteEntete, LienConnexion } from "./MenuCompte";
import Objets3D from "./Objets3D";
import BadgeNotifications from "./BadgeNotifications";
import BoutonHaut from "./BoutonHaut";
import MenuMobile from "./MenuMobile";
import MenuSuiveur from "./MenuSuiveur";
import { TagEcole } from "./Ecole";
import type { ObjetPlace } from "./objets-noms";

export type PageActive = "annonces" | "publier" | "demandes" | "profil";

type Props = {
  titre?: string;
  sousTitre?: string;
  // Page active dans la navigation (aria-current)
  actif?: PageActive;
  // Action principale à côté du titre (un seul bouton citron par écran)
  action?: React.ReactNode;
  // Objets 3D qui flottent dans le bandeau vert (ordinateur et tablette)
  decor?: ObjetPlace[];
  // Accueil en plein écran (26/11) : la feuille n'a plus de coins arrondis en haut ni de marges, chaque partie
  // de la page gère sa propre largeur
  plein?: boolean;
  children: React.ReactNode;
};

const ICONES: Record<PageActive, React.ReactNode> = {
  annonces: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="2" />
      <rect x="13" y="4" width="7" height="7" rx="2" />
      <rect x="4" y="13" width="7" height="7" rx="2" />
      <rect x="13" y="13" width="7" height="7" rx="2" />
    </>
  ),
  publier: <path d="M12 5v14M5 12h14" />,
  demandes: <path d="M5.5 4.5h13A2.5 2.5 0 0 1 21 7v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 3.5v-3.5h-1A2.5 2.5 0 0 1 3 14V7a2.5 2.5 0 0 1 2.5-2.5z" />,
  profil: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20c1.2-3.6 3.8-5.5 7-5.5s5.8 1.9 7 5.5" />
    </>
  ),
};

function Icone({ page }: { page: PageActive }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONES[page]}
    </svg>
  );
}

// Cadre des écrans de l'appli (maquette Annonces) : un bandeau vert en verre sur toute la largeur (en-tête, grand
// titre, objets 3D), puis la feuille du contenu, qui le recouvre en arrondi. Ordinateur : navigation en haut.
// Téléphone : la barre du bas de la maquette (Annonces, +, Demandes, Profil), avec le badge des notifications.
export default function CadreAppli({ titre, sousTitre, actif, action, decor, plein = false, children }: Props) {
  const compte = lireCompte();
  const courant = (page: PageActive) => (actif === page ? "page" : undefined);
  return (
    <div className={plein ? "cadre-appli cadre-plein" : "cadre-appli"}>
      <div className="bandeau-appli">
        {decor ? <Objets3D objets={decor} className="decor-bandeau" media="(min-width: 48rem)" /> : null}
        <header className="entete-appli conteneur-appli">
          <span className="flex items-center gap-2">
            <Link href="/accueil" aria-label="Trokéo, accueil" className="logo lien inline-flex min-h-11 items-center">
              TROKÉO
            </Link>
            <TagEcole />
          </span>
          <nav aria-label="Navigation principale" className="nav-appli">
            <Link href="/annonces" aria-current={courant("annonces")} className="lien-appli">
              Annonces
            </Link>
            <Link href="/annonces/publier" aria-current={courant("publier")} className="lien-appli">
              Publier une annonce
            </Link>
            <Link href="/demandes" aria-current={courant("demandes")} className="lien-appli">
              Mes demandes
              <Suspense fallback={null}>
                <BadgeNotifications />
              </Suspense>
            </Link>
          </nav>
          <div className="flex items-center justify-end gap-2 md:gap-3">
            <BoutonTheme />
            <Suspense fallback={<LienConnexion />}>
              <CompteEntete compte={compte} />
            </Suspense>
            {/* Téléphone : le menu en haut à droite, sur toutes les pages (07/11) */}
            <MenuMobile compte={compte} />
          </div>
        </header>
        {titre ? (
          // Repère pour les lecteurs d'écran : le titre de la page, juste avant son contenu (axe « region »)
          <section aria-labelledby="titre-page" className="bandeau-titre conteneur-appli">
            <div>
              <h1 id="titre-page" className="titre-appli apparition">{titre}</h1>
              {sousTitre ? <p className="sous-titre-appli apparition apparition-2">{sousTitre}</p> : null}
            </div>
            {action ? <div className="action-bandeau apparition apparition-3">{action}</div> : null}
          </section>
        ) : null}
      </div>
      <main className="feuille feuille-appli">
        {/* Changement d'écran : l'ancien contenu s'efface vers le haut, le nouveau monte (React ViewTransition,
            sans effet si le navigateur ne sait pas faire ou si le mouvement est réduit) */}
        <ViewTransition enter="glisse-entree" exit="glisse-sortie" default="none">
          <div className="conteneur-appli">{children}</div>
        </ViewTransition>
      </main>
      {/* Revenir en haut (26/11) : apparaît après un écran de défilement, sur toutes les pages de l'appli */}
      <BoutonHaut />
      {/* Téléphone : le bouton du menu suit le défilement quand l'en-tête sort de l'écran (26/11) */}
      <MenuSuiveur />
      {/* Téléphone : barre de navigation en bas de l'écran, seulement une fois connecté (07/11) */}
      <Suspense fallback={null}>
        <BarreBas compte={compte} actif={actif} />
      </Suspense>
    </div>
  );
}

// Barre du bas du téléphone (Annonces, +, Demandes, Profil) : utile seulement une fois connecté
async function BarreBas({ compte, actif }: { compte: ReturnType<typeof lireCompte>; actif?: PageActive }) {
  if (!(await compte)) return null;
  const courant = (page: PageActive) => (actif === page ? "page" : undefined);
  return (
    <nav aria-label="Navigation de l’appli" className="barre-bas">
      <Link href="/annonces" aria-current={courant("annonces")} className="onglet-bas">
        <Icone page="annonces" />
        Annonces
      </Link>
      <Link href="/annonces/publier" aria-current={courant("publier")} className="onglet-bas onglet-publier">
        <span className="rond-publier">
          <Icone page="publier" />
        </span>
        <span className="sr-only">Publier une annonce</span>
      </Link>
      <Link href="/demandes" aria-current={courant("demandes")} className="onglet-bas">
        <span className="relative">
          <Icone page="demandes" />
          <Suspense fallback={null}>
            <BadgeNotifications />
          </Suspense>
        </span>
        Demandes
      </Link>
      <Link href="/profil" aria-current={courant("profil")} className="onglet-bas">
        <Icone page="profil" />
        Profil
      </Link>
    </nav>
  );
}
