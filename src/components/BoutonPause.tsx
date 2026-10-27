"use client";

import { useEffect, useSyncExternalStore } from "react";
import { abonner, appliquerPause, ecrirePause, lirePause } from "../lib/mouvement";

// Bouton pause des animations (WCAG 2.2.2) : nom constant, état annoncé par aria-pressed.
// Caché quand l'appareil demande moins de mouvement, puisque rien ne bouge alors.
export default function BoutonPause() {
  const enPause = useSyncExternalStore(abonner, lirePause, () => false);

  useEffect(() => {
    appliquerPause(lirePause());
  }, []);

  return (
    <button type="button" aria-pressed={enPause} onClick={() => ecrirePause(!enPause)} className="btn-rond motion-reduce:hidden">
      <span className="sr-only">Mettre les animations en pause</span>
      {enPause ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M7 4.5v15l13-7.5z" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <rect x="5" y="4" width="5" height="16" rx="1.5" />
          <rect x="14" y="4" width="5" height="16" rx="1.5" />
        </svg>
      )}
    </button>
  );
}
