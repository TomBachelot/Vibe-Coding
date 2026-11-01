"use client";

import { useEffect, useRef, useState } from "react";
import { lirePause } from "../lib/mouvement";
import { abonnerTheme } from "../lib/theme";
import type { ObjetPlace } from "./objets-noms";
import type { SceneObjets } from "./scene-objets";

type Props = { objets: ObjetPlace[]; className?: string; children?: React.ReactNode; media?: string };

// Objets 3D des pages de l'appli (décoratifs, masqués aux lecteurs d'écran). Le repli (une icône à plat) s'affiche
// tant que la 3D n'est pas prête, et reste seul si l'appareil n'a pas de carte graphique ou économise ses données.
// Mouvement réduit ou animations mises en pause sur l'accueil : objets posés, immobiles.
// media : la 3D ne démarre que sur les écrans qui la montrent (ex. décor réservé à l'ordinateur)
export default function Objets3D({ objets, className = "", children, media }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scene = useRef<SceneObjets | null>(null);
  const derniers = useRef(objets);
  const [pret, setPret] = useState(false);
  const cle = JSON.stringify(objets);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !peutAfficher3D()) return;
    if (media && (typeof window.matchMedia !== "function" || !window.matchMedia(media).matches)) return;
    let fini = false;
    let desabonnerTheme = () => {};
    const statique = window.matchMedia("(prefers-reduced-motion: reduce)").matches || lirePause();

    const lancer = () =>
      import("./scene-objets")
        .then(({ demarrerObjets }) => {
          if (fini) return;
          const s = demarrerObjets(canvas, { objets: derniers.current, statique });
          scene.current = s;
          desabonnerTheme = abonnerTheme(() => s.changerCouleurs());
          return Promise.resolve(s.pret).then(() => {
            if (!fini) setPret(true);
          });
        })
        .catch(() => {
          // 3D facultative : le repli reste affiché
        });

    let annuler: () => void;
    if (typeof window.requestIdleCallback === "function") {
      const id = requestIdleCallback(lancer, { timeout: 1500 });
      annuler = () => cancelIdleCallback(id);
    } else {
      const id = setTimeout(lancer, 200);
      annuler = () => clearTimeout(id);
    }
    return () => {
      fini = true;
      annuler();
      desabonnerTheme();
      scene.current?.arreter();
      scene.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la scène est créée une fois ; ses objets changent ensuite par remplacer()
  }, []);

  // Autres objets (catégorie changée) : la scène les remplace, sans se recréer
  useEffect(() => {
    if (cle === JSON.stringify(derniers.current)) return;
    derniers.current = objets;
    scene.current?.remplacer(objets);
  }, [cle, objets]);

  return (
    <div className={`objets-3d ${className}`} data-pret={pret}>
      <div aria-hidden="true" className="objets-3d-repli">
        {children}
      </div>
      <canvas ref={ref} aria-hidden="true" className="objets-3d-canvas" />
    </div>
  );
}

function peutAfficher3D() {
  const connexion = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connexion?.saveData) return false;
  if (!("WebGLRenderingContext" in window)) return false;
  // Même essai que l'accueil (Fond3D) : refusé si l'appareil n'a qu'un rendu logiciel (sans carte graphique)
  const essai = document.createElement("canvas");
  const options = { failIfMajorPerformanceCaveat: true };
  const gl = (essai.getContext("webgl2", options) ?? essai.getContext("webgl", options)) as WebGLRenderingContext | null;
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return gl !== null;
}
