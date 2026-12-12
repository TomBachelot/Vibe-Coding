"use client";

import { useEffect } from "react";

// Univers de l'accueil sur téléphone (12/12, tes choix) : une carte à la fois, qu'on fait glisser à gauche ou à
// droite (défilement horizontal aimanté, en CSS), sans aucun contrôle. Toutes les 4 s, la carte suivante arrive
// seule ; après la dernière, retour à la première. Le défilement automatique fait une pause de 8 s quand tu fais
// glisser toi-même, ne tourne que lorsque la partie est à l'écran (et l'onglet visible), et jamais si l'appareil
// demande moins de mouvement. Sur ordinateur, rien : les sept cartes sont toutes visibles.
const TELEPHONE = "(max-width: 47.99rem)";
const INTERVALLE = 4000;
const PAUSE = 8000;

export default function CarrouselUnivers() {
  useEffect(() => {
    if (typeof window.matchMedia !== "function" || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const telephone = window.matchMedia(TELEPHONE);
    let bento: HTMLElement | null = null;
    let visible = false;
    let reprise = 0;

    const vue = new IntersectionObserver(
      (entrees) => {
        for (const e of entrees) visible = e.isIntersecting;
      },
      { threshold: 0.5 },
    );
    const toucher = () => {
      reprise = Date.now() + PAUSE;
    };

    const brancher = () => {
      const trouve = document.querySelector<HTMLElement>(".accueil-plein .bento");
      if (!trouve || trouve === bento) return;
      bento = trouve;
      vue.observe(bento);
      for (const type of ["pointerdown", "touchstart", "wheel"]) bento.addEventListener(type, toucher, { passive: true });
    };
    brancher();
    // Les univers arrivent en flux (lecture des titres d'annonces) : on attend qu'ils soient là
    const arrivees = new MutationObserver(brancher);
    arrivees.observe(document.body, { childList: true, subtree: true });

    const suivant = () => {
      if (!bento || !visible || !telephone.matches || document.hidden || Date.now() < reprise) return;
      const tuiles = [...bento.children] as HTMLElement[];
      if (tuiles.length < 2) return;
      const bord = bento.getBoundingClientRect().left + parseFloat(getComputedStyle(bento).paddingLeft || "0");
      // La carte affichée : celle dont le bord gauche est le plus proche du bord du carrousel
      let courante = 0;
      tuiles.forEach((t, i) => {
        if (Math.abs(t.getBoundingClientRect().left - bord) < Math.abs(tuiles[courante].getBoundingClientRect().left - bord)) courante = i;
      });
      const cible = tuiles[(courante + 1) % tuiles.length];
      bento.scrollTo({ left: bento.scrollLeft + cible.getBoundingClientRect().left - bord, behavior: "smooth" });
    };
    const minuterie = window.setInterval(suivant, INTERVALLE);

    return () => {
      window.clearInterval(minuterie);
      arrivees.disconnect();
      vue.disconnect();
      if (bento) for (const type of ["pointerdown", "touchstart", "wheel"]) bento.removeEventListener(type, toucher);
    };
  }, []);
  return null;
}
