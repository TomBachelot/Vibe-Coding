"use client";

import { useEffect } from "react";

// Apparitions de l'accueil (12/11, puis plein écran le 26/11) : chaque partie .revele s'anime quand elle arrive à
// l'écran (même celles chargées plus tard, en flux) : ses titres montent mot par mot, ses éléments arrivent l'un
// après l'autre (--rang), et ses chiffres [data-compte] défilent jusqu'à leur valeur. Rien du tout si l'appareil demande moins de mouvement ; sans JavaScript, tout
// est simplement là.
// Un chiffre défile de 0 à sa valeur en 1,2 s ; le texte final est celui affiché par le serveur
function compter(el: HTMLElement) {
  const valeur = Number(el.dataset.compte);
  if (!Number.isFinite(valeur) || valeur <= 0) return;
  const final = el.textContent;
  const t0 = performance.now();
  const pas = (t: number) => {
    const p = Math.min(1, (t - t0) / 1200);
    el.textContent = p < 1 ? Math.round(valeur * (1 - Math.pow(1 - p, 3))).toLocaleString("fr-FR") : final;
    if (p < 1) requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
}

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
            e.target.querySelectorAll<HTMLElement>("[data-compte]").forEach(compter);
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
