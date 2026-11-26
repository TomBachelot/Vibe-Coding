"use client";

import { useEffect } from "react";

// Survol des cartes de campus de l'accueil (26/11) : la carte s'incline vers la souris, un reflet de lumière suit le
// curseur, et le fond de la partie prend la couleur du campus survolé. Une seule écoute sur la page (les cartes
// arrivent en flux, parfois après ce script). Souris seulement, jamais si l'appareil demande moins de mouvement ;
// sans JavaScript, les cartes gardent leur survol simple.
const CARTE = ".accueil-plein .ep-campus .tuile-campus";

export default function EffetsCampus() {
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let active: HTMLElement | null = null;

    const lacher = () => {
      if (!active) return;
      for (const p of ["--rx", "--ry", "--gx", "--gy"]) active.style.removeProperty(p);
      const partie = active.closest<HTMLElement>(".dia");
      if (partie) delete partie.dataset.survol;
      active = null;
    };

    const bouger = (e: PointerEvent) => {
      const carte = (e.target as Element | null)?.closest<HTMLElement>(CARTE) ?? null;
      if (carte !== active) {
        lacher();
        if (!carte) return;
        active = carte;
        const partie = carte.closest<HTMLElement>(".dia");
        if (partie) {
          partie.style.setProperty("--teinte", getComputedStyle(carte).getPropertyValue("--t-fond"));
          partie.dataset.survol = "1";
        }
      }
      if (!carte) return;
      const r = carte.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      carte.style.setProperty("--rx", `${((0.5 - y) * 10).toFixed(2)}deg`);
      carte.style.setProperty("--ry", `${((x - 0.5) * 12).toFixed(2)}deg`);
      carte.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
      carte.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
    };

    document.addEventListener("pointermove", bouger, { passive: true });
    document.addEventListener("pointerleave", lacher);
    return () => {
      document.removeEventListener("pointermove", bouger);
      document.removeEventListener("pointerleave", lacher);
      lacher();
    };
  }, []);
  return null;
}
