"use client";

import { useEffect } from "react";

// Mouvements de l'accueil complet (12/11), montés une seule fois sur la page :
// - les sections .revele apparaissent en montant quand elles entrent à l'écran (même celles qui arrivent plus tard,
//   chargées en flux) ;
// - les éléments [data-incline] s'inclinent légèrement vers la souris ; le bandeau photo [data-parallaxe] décale
//   ses cartes de verre selon la souris.
// Rien ne bouge si l'appareil demande moins de mouvement, ni au toucher ; sans JavaScript, tout est simplement là.
export default function Mouvements() {
  useEffect(() => {
    if (typeof window.matchMedia !== "function" || typeof IntersectionObserver === "undefined") return;
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const racine = document.documentElement;
    if (reduit) return;

    racine.dataset.revele = "1";
    const vus = new IntersectionObserver(
      (entrees) => {
        for (const e of entrees) {
          if (e.isIntersecting) {
            (e.target as HTMLElement).dataset.vu = "1";
            vus.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.12 },
    );
    const observer = () => document.querySelectorAll<HTMLElement>(".revele:not([data-vu])").forEach((el) => vus.observe(el));
    observer();
    const arrivees = new MutationObserver(observer);
    arrivees.observe(document.body, { childList: true, subtree: true });
    // Filet de sécurité : rien ne reste caché si l'observateur ne se déclenche pas
    const secours = window.setTimeout(() => document.querySelectorAll<HTMLElement>(".revele").forEach((el) => (el.dataset.vu = "1")), 6000);

    const souris = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let image = 0;
    const bouger = (ev: PointerEvent) => {
      if (!souris) return;
      cancelAnimationFrame(image);
      image = requestAnimationFrame(() => {
        const cible = (ev.target as Element | null)?.closest<HTMLElement>("[data-incline]");
        document.querySelectorAll<HTMLElement>("[data-incline][data-incline-actif]").forEach((el) => {
          if (el !== cible) {
            el.style.removeProperty("--rx");
            el.style.removeProperty("--ry");
            delete el.dataset.inclineActif;
          }
        });
        if (cible) {
          const r = cible.getBoundingClientRect();
          const x = (ev.clientX - r.left) / r.width - 0.5;
          const y = (ev.clientY - r.top) / r.height - 0.5;
          cible.style.setProperty("--rx", `${(-y * 8).toFixed(2)}deg`);
          cible.style.setProperty("--ry", `${(x * 10).toFixed(2)}deg`);
          cible.dataset.inclineActif = "1";
        }
        const heros = document.querySelector<HTMLElement>("[data-parallaxe]");
        if (heros) {
          const r = heros.getBoundingClientRect();
          if (ev.clientY >= r.top && ev.clientY <= r.bottom) {
            heros.style.setProperty("--px", ((ev.clientX - r.left) / r.width - 0.5).toFixed(3));
            heros.style.setProperty("--py", ((ev.clientY - r.top) / r.height - 0.5).toFixed(3));
          }
        }
      });
    };
    window.addEventListener("pointermove", bouger, { passive: true });

    // Défilement : chaque bloc [data-defilement] reçoit son avancement --p (0 → 1). « sortie » : le bloc quitte
    // l'écran par le haut (le bandeau vidéo se rétrécit en carte) ; « traversee » : un bloc épinglé est traversé
    // (les mots d'une grande phrase s'allument un à un).
    let imageDefilement = 0;
    const defiler = () => {
      cancelAnimationFrame(imageDefilement);
      imageDefilement = requestAnimationFrame(() => {
        document.querySelectorAll<HTMLElement>("[data-defilement]").forEach((el) => {
          const r = el.getBoundingClientRect();
          const course = el.dataset.defilement === "traversee" ? r.height - window.innerHeight : r.height;
          const p = course > 0 ? Math.min(1, Math.max(0, -r.top / course)) : 0;
          el.style.setProperty("--p", p.toFixed(3));
        });
      });
    };
    defiler();
    window.addEventListener("scroll", defiler, { passive: true });
    window.addEventListener("resize", defiler, { passive: true });

    return () => {
      vus.disconnect();
      arrivees.disconnect();
      window.clearTimeout(secours);
      window.removeEventListener("pointermove", bouger);
      window.removeEventListener("scroll", defiler);
      window.removeEventListener("resize", defiler);
      cancelAnimationFrame(image);
      cancelAnimationFrame(imageDefilement);
      delete racine.dataset.revele;
    };
  }, []);
  return null;
}
