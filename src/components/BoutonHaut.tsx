"use client";

import { useEffect, useState } from "react";

// Bouton « Revenir en haut » (26/11, ta demande) : il apparaît dès qu'on a fait défiler plus d'un écran, en bas à
// droite (au-dessus de la barre du bas sur téléphone), et remonte tout en haut en un glissement doux d'environ
// 0,7 s. Si l'appareil demande moins de mouvement, le saut est immédiat. Au clavier, le curseur revient ensuite au
// début de la page (le lien d'accueil), pour continuer la lecture depuis le haut.
const DUREE = 700;
const adoucir = (t: number) => 1 - Math.pow(1 - t, 4);

export default function BoutonHaut() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const suivre = () => setVisible(window.scrollY > window.innerHeight);
    suivre();
    window.addEventListener("scroll", suivre, { passive: true });
    return () => window.removeEventListener("scroll", suivre);
  }, []);

  const remonter = () => {
    const reduit = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const depart = window.scrollY;
    const fin = () => document.querySelector<HTMLElement>('a[aria-label="Trokéo, accueil"]')?.focus({ preventScroll: true });
    if (reduit || depart < 2) {
      window.scrollTo(0, 0);
      fin();
      return;
    }
    // L'aimantation du défilement (téléphone) est coupée le temps du glissement, sinon elle le ferait sauter
    const racine = document.documentElement;
    racine.style.scrollSnapType = "none";
    const t0 = performance.now();
    const pas = (t: number) => {
      const p = Math.min(1, (t - t0) / DUREE);
      window.scrollTo(0, depart * (1 - adoucir(p)));
      if (p < 1) requestAnimationFrame(pas);
      else {
        racine.style.removeProperty("scroll-snap-type");
        fin();
      }
    };
    requestAnimationFrame(pas);
  };

  return (
    <button type="button" onClick={remonter} className="bouton-haut" data-visible={visible || undefined} aria-label="Revenir en haut de la page" aria-hidden={!visible || undefined} tabIndex={visible ? 0 : -1}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 19V5" />
        <path d="m6 11 6-6 6 6" />
      </svg>
    </button>
  );
}
