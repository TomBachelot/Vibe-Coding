"use client";

import { useEffect } from "react";

// Menu du téléphone toujours à portée (26/11, ton choix) : dès que l'en-tête sort de l'écran, le bouton rond du
// menu se fixe en haut à droite (globals.css, :root[data-menu-flottant]) ; il reprend sa place quand l'en-tête
// revient. Seul le bouton suit, sans barre ni logo. Sans JavaScript, le menu reste dans l'en-tête.
export default function MenuSuiveur() {
  useEffect(() => {
    const entete = document.querySelector(".entete-appli");
    if (!entete || typeof IntersectionObserver === "undefined") return;
    const racine = document.documentElement;
    const suivi = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) delete racine.dataset.menuFlottant;
      else racine.dataset.menuFlottant = "1";
    });
    suivi.observe(entete);
    return () => {
      suivi.disconnect();
      delete racine.dataset.menuFlottant;
    };
  }, []);
  return null;
}
