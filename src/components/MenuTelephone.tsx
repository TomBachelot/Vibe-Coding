"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

// Menu du téléphone en plein écran, façon Apple (12/12, ton choix). Le bouton reste un <details> natif ; à
// l'ouverture, le menu est posé directement dans <body>, hors de l'en-tête : sur iPhone, Safari coupait le petit
// panneau au bas de l'en-tête (qui masque ce qui dépasse) et le premier bloc passait devant. Ici, rien ne peut
// le recouvrir ni le couper, quel que soit le navigateur.
// Fenêtre de dialogue : le focus va sur la fenêtre, Tab reste dans le menu, Échap le referme (FermetureMenus.tsx)
// et rend le focus au bouton ; la page ne défile pas derrière. Sans JavaScript, le petit panneau d'origine s'ouvre
// sous le bouton.
export default function MenuTelephone({ bouton, icone, children }: { bouton: React.ReactNode; icone: React.ReactNode; children: React.ReactNode }) {
  const details = useRef<HTMLDetailsElement>(null);
  const fenetre = useRef<HTMLDivElement>(null);
  const [ouvert, setOuvert] = useState(false);
  // Dans le navigateur seulement (au rendu serveur, le petit panneau d'origine)
  const navigateur = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const corps = navigateur ? document.body : null;

  // Au clavier seulement, le focus revient au bouton du menu ; au doigt, rien n'est mis en avant (13/12)
  const fermer = (auClavier: boolean) => {
    if (details.current) details.current.open = false;
    if (auClavier) rendreFocus();
  };

  useEffect(() => {
    if (!ouvert) return;
    const racine = document.documentElement;
    const avant = racine.style.overflow;
    racine.style.overflow = "hidden";
    // Le focus va sur la fenêtre elle-même (pas sur la croix) : rien n'est mis en avant à l'ouverture (13/12, ton choix)
    fenetre.current?.focus({ preventScroll: true });
    // Tab et Maj+Tab tournent dans le menu
    const tab = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !fenetre.current) return;
      const focusables = [...fenetre.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
      if (!focusables.length) return;
      const premier = focusables[0];
      const dernier = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === premier) {
        e.preventDefault();
        dernier.focus();
      } else if (!e.shiftKey && document.activeElement === dernier) {
        e.preventDefault();
        premier.focus();
      }
    };
    document.addEventListener("keydown", tab);
    return () => {
      racine.style.overflow = avant;
      document.removeEventListener("keydown", tab);
    };
  }, [ouvert]);

  // Un lien suivi referme le menu (la déconnexion, un envoi de formulaire, se charge de la suite elle-même)
  const clic = (e: React.MouseEvent) => {
    if ((e.target as Element).closest("a[href]")) fermer(false);
  };

  return (
    <details ref={details} className="menu-mobile relative md:hidden" onToggle={(e) => setOuvert(e.currentTarget.open)}>
      <summary className="btn-rond">{bouton}</summary>
      {!corps ? (
        <nav aria-label="Menu" className="menu-panneau">
          {children}
        </nav>
      ) : ouvert ? (
        createPortal(
          <div ref={fenetre} role="dialog" aria-modal="true" aria-label="Menu" tabIndex={-1} className="menu-plein" onClick={clic}>
            <div className="menu-plein-haut">
              <Link href="/accueil" aria-label="Trokéo, accueil" className="logo lien menu-plein-logo">
                TROKÉO
              </Link>
              <button type="button" className="btn-rond menu-plein-fermer" onClick={(e) => fermer(e.detail === 0)}>
                <span className="sr-only">Fermer le menu</span>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <nav aria-label="Menu" className="menu-plein-liens">
              {children}
            </nav>
          </div>,
          corps,
        )
      ) : null}
      {/* Après défilement : le bouton flottant, posé lui aussi dans <body> (Safari cachait le bouton fixé dans
          l'en-tête) ; il n'apparaît que lorsque l'en-tête est sorti de l'écran (MenuSuiveur.tsx) */}
      {corps
        ? createPortal(
            <button
              type="button"
              className="btn-rond menu-flottant"
              aria-label="Menu"
              aria-expanded={ouvert}
              onClick={() => {
                if (details.current) details.current.open = true;
              }}
            >
              {icone}
            </button>,
            corps,
          )
        : null}
    </details>
  );
}

// Le focus revient au bouton du menu qu'on voit : le bouton flottant après défilement, sinon celui de l'en-tête
// (sans faire remonter la page)
export function rendreFocus() {
  const flottant = document.documentElement.dataset.menuFlottant ? document.querySelector<HTMLElement>(".menu-flottant") : null;
  (flottant ?? document.querySelector<HTMLElement>("details.menu-mobile > summary"))?.focus({ preventScroll: true });
}
