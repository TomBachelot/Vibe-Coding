"use client";

import { useEffect } from "react";

const BOUTONS = ".btn, .btn-rond, .pilule-nav";

// Animation « encre » des boutons (05/11) : quand le curseur entre dans un bouton, on note ce point (--x, --y)
// et le rayon du cercle qui couvrira tout le bouton depuis là (--r). La charte fait le reste en CSS. Un seul
// écouteur pour toute la page ; sans JavaScript, le cercle part du centre.
export default function EncreBoutons() {
  useEffect(() => {
    const entrer = (e: PointerEvent) => {
      const bouton = (e.target as Element | null)?.closest?.(BOUTONS) as HTMLElement | null;
      if (!bouton || (e.relatedTarget instanceof Node && bouton.contains(e.relatedTarget))) return;
      const r = bouton.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      // Rayon qui atteint le coin le plus éloigné, avec une petite marge : le bouton est couvert jusqu'au bord
      const loin = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
      bouton.style.setProperty("--x", `${x}px`);
      bouton.style.setProperty("--y", `${y}px`);
      bouton.style.setProperty("--r", `${Math.ceil(loin) + 4}px`);
    };
    document.addEventListener("pointerover", entrer);
    return () => document.removeEventListener("pointerover", entrer);
  }, []);
  return null;
}
