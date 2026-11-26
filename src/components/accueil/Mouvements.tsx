"use client";

import { useEffect } from "react";

// Apparitions de l'accueil (12/11, plein écran le 26/11) : chaque partie .revele s'anime quand elle arrive à l'écran
// (même celles chargées plus tard, en flux) : ses titres montent mot par mot, ses éléments arrivent l'un après
// l'autre (--rang), ses chiffres roulent jusqu'à leur valeur (Scenes.tsx). L'animation se rejoue à chaque retour
// sur la partie (ton choix du 26/11) : une partie sortie entièrement de l'écran est remise à zéro, hors de la vue.
// Rien du tout si l'appareil demande moins de mouvement ; sans JavaScript, tout est simplement là.
export default function Mouvements() {
  useEffect(() => {
    if (typeof window.matchMedia !== "function" || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const racine = document.documentElement;
    racine.dataset.revele = "1";
    // Entrée : quand le haut de la partie atteint les deux tiers de l'écran (on voit l'animation, au lieu de la
    // manquer pendant le glissement d'une partie à l'autre)
    const entree = new IntersectionObserver(
      (entrees) => {
        for (const e of entrees) if (e.isIntersecting) (e.target as HTMLElement).dataset.vu = "1";
      },
      { rootMargin: "0px 0px -35% 0px", threshold: 0 },
    );
    // Sortie : seulement quand plus rien de la partie n'est à l'écran, pour ne jamais la voir disparaître
    const sortie = new IntersectionObserver(
      (entrees) => {
        for (const e of entrees) if (!e.isIntersecting) delete (e.target as HTMLElement).dataset.vu;
      },
      { threshold: 0 },
    );
    const suivis = new WeakSet<Element>();
    const observer = () =>
      // Les cartes des étapes sont suivies une à une : sur téléphone, elles arrivent l'une après l'autre en défilant
      document.querySelectorAll<HTMLElement>(".revele, .accueil-plein .ep-etapes > li").forEach((el) => {
        if (suivis.has(el)) return;
        suivis.add(el);
        entree.observe(el);
        sortie.observe(el);
      });
    observer();
    const arrivees = new MutationObserver(observer);
    arrivees.observe(document.body, { childList: true, subtree: true });
    // À l'impression, tout est montré d'un coup (rien ne reste caché sur le papier). Pas de minuterie : elle
    // montrait toutes les parties avant qu'on les fasse défiler, et les animations ne se voyaient plus.
    const toutMontrer = () => document.querySelectorAll<HTMLElement>(".revele").forEach((el) => (el.dataset.vu = "1"));
    window.addEventListener("beforeprint", toutMontrer);
    return () => {
      entree.disconnect();
      sortie.disconnect();
      arrivees.disconnect();
      window.removeEventListener("beforeprint", toutMontrer);
      delete racine.dataset.revele;
    };
  }, []);
  return null;
}
