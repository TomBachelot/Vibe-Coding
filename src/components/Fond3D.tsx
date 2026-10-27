"use client";

import { useEffect, useRef, useState } from "react";
import { abonner, lirePause } from "../lib/mouvement";
import { abonnerTheme } from "../lib/theme";

// Objets 3D flottants de l'accueil (décoratifs, masqués aux lecteurs d'écran).
// Three.js n'est chargé qu'une fois la page affichée et au repos, et jamais sans carte graphique
// ni en mode « économie de données » : la page reste alors complète sans eux.
export default function Fond3D() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [pret, setPret] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !peutAfficher3D()) return;
    let fini = false;
    let arreter = () => {};
    const mouvementReduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const lancer = () =>
      import("./scene3d")
        .then(({ demarrerScene }) => {
          if (fini) return;
          const scene = demarrerScene(canvas, { mouvementReduit, enPause: lirePause() });
          const desabonner = abonner(() => scene.mettreEnPause(lirePause()));
          const desabonnerTheme = abonnerTheme(() => scene.changerCouleurs());
          arreter = () => {
            desabonner();
            desabonnerTheme();
            scene.arreter();
          };
          return Promise.resolve(scene.pret).then(() => {
            if (!fini) setPret(true);
          });
        })
        .catch(() => {
          // 3D facultative : si elle ne charge pas, la page reste complète sans elle
        });

    // On attend que la page soit au repos pour ne pas ralentir son affichage
    let annulerAttente: () => void;
    if (typeof window.requestIdleCallback === "function") {
      const id = requestIdleCallback(lancer, { timeout: 2000 });
      annulerAttente = () => cancelIdleCallback(id);
    } else {
      const id = setTimeout(lancer, 300);
      annulerAttente = () => clearTimeout(id);
    }

    return () => {
      fini = true;
      annulerAttente();
      arreter();
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={pret ? "fond-3d fond-3d-pret" : "fond-3d"} />;
}

function peutAfficher3D() {
  const connexion = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connexion?.saveData) return false;
  if (!("WebGLRenderingContext" in window)) return false;
  // Essai sur un canvas jetable : refusé si l'appareil n'a qu'un rendu logiciel (sans carte graphique).
  // Le contexte d'essai est rendu aussitôt pour ne pas en garder un de plus.
  const essai = document.createElement("canvas");
  const options = { failIfMajorPerformanceCaveat: true };
  const gl = (essai.getContext("webgl2", options) ?? essai.getContext("webgl", options)) as WebGLRenderingContext | null;
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return gl !== null;
}
