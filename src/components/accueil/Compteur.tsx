"use client";

import { useEffect, useRef, useState } from "react";

// Un chiffre qui compte jusqu'à sa valeur quand il arrive à l'écran (1,2 s). La vraie valeur est toujours dans
// la page (lecteurs d'écran, sans JavaScript) ; mouvement réduit : la valeur directement.
export default function Compteur({ valeur }: { valeur: number }) {
  const [affiche, setAffiche] = useState(valeur);
  const element = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = element.current;
    if (!el || typeof window.matchMedia !== "function" || typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let image = 0;
    const vu = new IntersectionObserver(
      ([entree]) => {
        if (!entree?.isIntersecting) return;
        vu.disconnect();
        const debut = performance.now();
        const pas = (t: number) => {
          const avance = Math.min(1, (t - debut) / 1200);
          setAffiche(Math.round(valeur * (1 - Math.pow(1 - avance, 3))));
          if (avance < 1) image = requestAnimationFrame(pas);
        };
        setAffiche(0);
        image = requestAnimationFrame(pas);
      },
      { threshold: 0.6 },
    );
    vu.observe(el);
    return () => {
      vu.disconnect();
      cancelAnimationFrame(image);
    };
  }, [valeur]);

  return (
    <span ref={element} className="compteur-chiffre">
      <span aria-hidden="true">{affiche.toLocaleString("fr-FR")}</span>
      <span className="sr-only">{valeur.toLocaleString("fr-FR")}</span>
    </span>
  );
}
