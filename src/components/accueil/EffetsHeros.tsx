"use client";

import { useEffect } from "react";

// Premier écran de l'accueil (26/11) : le grand titre suit un peu la souris (quelques pixels), pour donner de la
// profondeur. Souris seulement, jamais si l'appareil demande moins de mouvement.
export default function EffetsHeros() {
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 48rem)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const heros = document.querySelector<HTMLElement>(".dia-heros");
    if (!heros) return;
    let image = 0;
    const bouger = (e: PointerEvent) => {
      cancelAnimationFrame(image);
      image = requestAnimationFrame(() => {
        const r = heros.getBoundingClientRect();
        heros.style.setProperty("--sx", (((e.clientX - r.left) / r.width - 0.5) * 2).toFixed(3));
        heros.style.setProperty("--sy", (((e.clientY - r.top) / r.height - 0.5) * 2).toFixed(3));
      });
    };
    const quitter = () => {
      heros.style.removeProperty("--sx");
      heros.style.removeProperty("--sy");
    };
    heros.addEventListener("pointermove", bouger);
    heros.addEventListener("pointerleave", quitter);
    return () => {
      cancelAnimationFrame(image);
      heros.removeEventListener("pointermove", bouger);
      heros.removeEventListener("pointerleave", quitter);
    };
  }, []);
  return null;
}
