"use client";

import { useEffect } from "react";
import { rendreFocus } from "./MenuTelephone";

const MENUS = "details.menu-mobile[open], details.menu-compte[open]";

// Les menus (téléphone, compte) se referment d'un clic ailleurs dans la page, ou avec la touche Échap (07/11).
// Ce sont des <details> natifs : sans JavaScript, ils restent utilisables (un clic sur le bouton les referme).
export default function FermetureMenus() {
  useEffect(() => {
    const fermer = (garder: EventTarget | null) => {
      for (const menu of document.querySelectorAll<HTMLDetailsElement>(MENUS)) {
        // Le menu plein écran du téléphone est posé dans <body>, hors de son <details> : un clic dedans le garde ouvert
        const dedans = garder instanceof Node && (menu.contains(garder) || (garder instanceof Element && garder.closest(".menu-plein")));
        if (!dedans) menu.open = false;
      }
    };
    const clic = (e: PointerEvent) => fermer(e.target);
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const ouvert = document.querySelector<HTMLDetailsElement>(MENUS);
      if (!ouvert) return;
      fermer(null);
      // Menu du téléphone : le bouton qu'on voit (flottant après défilement), sans faire remonter la page
      if (ouvert.classList.contains("menu-mobile")) rendreFocus();
      else ouvert.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", clic);
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("pointerdown", clic);
      document.removeEventListener("keydown", touche);
    };
  }, []);
  return null;
}
