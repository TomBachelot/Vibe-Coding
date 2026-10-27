"use client";

import { ecrireTheme, lireTheme } from "../lib/theme";

// Bouton soleil/lune (charte : « Deux thèmes »). Ses deux noms et ses deux icônes sont dans la page ;
// la charte masque ceux du thème qui n'est pas affiché. Le bon nom est donc lu dès l'affichage,
// avant même que React soit prêt, et le thème est relu au moment du clic.
export default function BoutonTheme() {
  return (
    <button type="button" onClick={() => ecrireTheme(lireTheme() === "clair" ? "sombre" : "clair")} className="btn-rond">
      <span className="si-sombre">
        <span className="sr-only">Passer en thème clair</span>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      </span>
      <span className="si-clair">
        <span className="sr-only">Passer en thème sombre</span>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
      </span>
    </button>
  );
}
