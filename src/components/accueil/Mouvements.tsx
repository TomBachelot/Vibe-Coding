"use client";

import { useEffect } from "react";

// Apparitions de l'accueil (12/11, puis plein écran le 26/11) : chaque partie .revele s'anime quand elle arrive à
// l'écran (même celles chargées plus tard, en flux) : ses titres montent mot par mot, ses éléments arrivent l'un
// après l'autre (--rang), et ses chiffres roulent jusqu'à leur valeur (Scenes.tsx). Rien du tout si l'appareil demande moins de mouvement ; sans JavaScript, tout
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
      // Une partie s'anime quand son haut atteint les deux tiers de l'écran : on voit l'animation, au lieu de la
      // manquer pendant le glissement d'une partie à l'autre
      { rootMargin: "0px 0px -35% 0px", threshold: 0 },
    );
    const observer = () => document.querySelectorAll<HTMLElement>(".revele:not([data-vu])").forEach((el) => vus.observe(el));
    observer();
    const arrivees = new MutationObserver(observer);
    arrivees.observe(document.body, { childList: true, subtree: true });
    // À l'impression, tout est montré d'un coup (rien ne reste caché sur le papier). Plus de minuterie : elle
    // montrait toutes les parties au bout de 6 s, avant qu'on les fasse défiler, et les animations ne se voyaient plus.
    const toutMontrer = () => document.querySelectorAll<HTMLElement>(".revele").forEach((el) => (el.dataset.vu = "1"));
    window.addEventListener("beforeprint", toutMontrer);
    return () => {
      vus.disconnect();
      arrivees.disconnect();
      window.removeEventListener("beforeprint", toutMontrer);
      delete racine.dataset.revele;
    };
  }, []);
  return null;
}
