"use client";

import { useEffect } from "react";

// Projecteur des campus de l'accueil (26/11, ton choix) : la carte survolée sort de la grille et vient au centre de
// l'écran, en grand, où elle flotte doucement ; les autres s'effacent et le fond de la partie prend sa couleur.
// Elle revient à sa place quand la souris quitte les campus. Le projecteur est une copie décorative (masquée aux
// lecteurs d'écran, jamais cliquable) : la vraie carte, dans la grille, reste le lien. Souris seulement, jamais si
// l'appareil demande moins de mouvement ; une seule écoute sur la page (les cartes arrivent en flux).
const CARTE = ".accueil-plein .ep-campus .tuile-campus";

export default function EffetsCampus() {
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 48rem)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let active: HTMLElement | null = null;
    let copie: HTMLElement | null = null;

    const eteindre = () => {
      if (!active) return;
      const partie = active.closest<HTMLElement>(".dia");
      const grille = active.closest<HTMLElement>(".ep-campus");
      if (partie) delete partie.dataset.projecteur;
      if (grille) delete grille.dataset.projecteur;
      active.removeAttribute("data-eclairee");
      const c = copie;
      if (c) {
        c.dataset.sortie = "1";
        window.setTimeout(() => c.remove(), 350);
      }
      active = null;
      copie = null;
    };

    const allumer = (carte: HTMLElement) => {
      eteindre();
      const partie = carte.closest<HTMLElement>(".dia");
      const grille = carte.closest<HTMLElement>(".ep-campus");
      if (!partie || !grille) return;
      active = carte;
      carte.setAttribute("data-eclairee", "");
      partie.style.setProperty("--teinte", getComputedStyle(carte).getPropertyValue("--t-fond"));
      partie.dataset.projecteur = "1";
      grille.dataset.projecteur = "1";

      // La copie part de la place de la carte et rejoint le centre de l'écran
      const r = carte.getBoundingClientRect();
      const p = partie.getBoundingClientRect();
      const c = carte.cloneNode(true) as HTMLElement;
      c.removeAttribute("href");
      c.removeAttribute("data-eclairee");
      c.setAttribute("aria-hidden", "true");
      c.setAttribute("inert", "");
      c.classList.add("campus-projecteur");
      const largeur = Math.min(380, window.innerWidth * 0.32);
      const echelle = largeur / r.width;
      c.style.width = `${r.width}px`;
      c.style.left = `${p.width / 2 - r.width / 2}px`;
      c.style.top = `${window.innerHeight / 2 - p.top - r.height / 2}px`;
      const dx = r.left - p.left - (p.width / 2 - r.width / 2);
      const dy = r.top - p.top - (window.innerHeight / 2 - p.top - r.height / 2);
      c.style.setProperty("--depart", `translate(${dx}px, ${dy}px) scale(1)`);
      c.style.setProperty("--arrivee", `translate(0, 0) scale(${echelle.toFixed(3)})`);
      partie.appendChild(c);
      copie = c;
      requestAnimationFrame(() => requestAnimationFrame(() => c.setAttribute("data-arrivee", "")));
    };

    const bouger = (e: PointerEvent) => {
      const cible = e.target as Element | null;
      if (cible?.closest(".campus-projecteur")) return;
      const carte = cible?.closest<HTMLElement>(CARTE) ?? null;
      if (carte && carte !== active) allumer(carte);
      else if (!carte && active && !cible?.closest(".ep-campus")) eteindre();
    };

    document.addEventListener("pointermove", bouger, { passive: true });
    document.addEventListener("pointerleave", eteindre);
    window.addEventListener("scroll", eteindre, { passive: true });
    return () => {
      document.removeEventListener("pointermove", bouger);
      document.removeEventListener("pointerleave", eteindre);
      window.removeEventListener("scroll", eteindre);
      eteindre();
    };
  }, []);
  return null;
}
