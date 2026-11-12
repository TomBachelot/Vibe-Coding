"use client";

import { useEffect } from "react";

// Fondus doux de l'accueil (12/11, ton choix) : chaque bloc .revele apparaît en fondu, avec un léger glissement,
// quand il arrive à l'écran (même ceux chargés plus tard, en flux) ; ses éléments arrivent l'un après l'autre
// (--rang). Rien d'autre ne bouge. Rien du tout si l'appareil demande moins de mouvement ; sans JavaScript, tout
// est simplement là.
export default function Mouvements() {
  useEffect(() => {
    if (typeof window.matchMedia !== "function" || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const racine = document.documentElement;
    racine.dataset.revele = "1";
    const vus = new IntersectionObserver(
      (entrees) => {
        for (const e of entrees) {
          if (e.isIntersecting) {
            (e.target as HTMLElement).dataset.vu = "1";
            vus.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    const observer = () => document.querySelectorAll<HTMLElement>(".revele:not([data-vu])").forEach((el) => vus.observe(el));
    observer();
    const arrivees = new MutationObserver(observer);
    arrivees.observe(document.body, { childList: true, subtree: true });
    // Filet de sécurité : rien ne reste caché si l'observateur ne se déclenche pas
    const secours = window.setTimeout(() => document.querySelectorAll<HTMLElement>(".revele").forEach((el) => (el.dataset.vu = "1")), 6000);
    return () => {
      vus.disconnect();
      arrivees.disconnect();
      window.clearTimeout(secours);
      delete racine.dataset.revele;
    };
  }, []);
  return null;
}
