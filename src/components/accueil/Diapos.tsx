"use client";

import { useEffect, useState } from "react";

// Défilement en diapos de l'accueil (26/11, ton choix) :
// - ordinateur (64 rem et plus, souris) : un coup de molette, ou Page suivante, Espace, flèches, passe à la partie
//   voisine, dans un glissement d'environ 0,8 s. Une partie plus haute que l'écran défile normalement jusqu'à son
//   bord avant de passer à la suivante. Des points à droite montrent où l'on est et permettent d'y aller ;
// - téléphone et tablette : le défilement s'aimante au début de chaque partie (CSS, :root[data-diapos]).
// Si l'appareil demande moins de mouvement, le saut est immédiat. Sans JavaScript, la page défile normalement.
// Étapes une par une (26/11, ton choix) : une partie marquée data-etapes="3" (Comment ça marche), atteinte en
// descendant, fait entrer une carte à chaque coup de molette (data-pas), puis le défilement reprend normalement.
type Partie = { id: string; nom: string };

const ORDINATEUR = "(min-width: 64rem) and (hover: hover) and (pointer: fine)";
const DUREE = 800;
const adoucir = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export default function Diapos() {
  const [parties, setParties] = useState<Partie[]>([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const racine = document.documentElement;
    racine.dataset.diapos = "1";
    const sections = () => Array.from(document.querySelectorAll<HTMLElement>(".accueil-plein > .dia"));
    const lister = () =>
      setParties(
        sections().map((s, i) => {
          if (!s.id) s.id = `partie-${i + 1}`;
          return { id: s.id, nom: s.dataset.dia ?? `Partie ${i + 1}` };
        }),
      );
    lister();
    const arrivees = new MutationObserver(lister);
    const conteneur = document.querySelector(".accueil-plein");
    if (conteneur) arrivees.observe(conteneur, { childList: true });

    // Partie active : celle qui occupe le milieu de l'écran
    const suivi = () => {
      const milieu = window.innerHeight / 2;
      const i = sections().findIndex((s) => {
        const r = s.getBoundingClientRect();
        return r.top <= milieu && r.bottom > milieu;
      });
      if (i >= 0) setActive(i);
    };
    window.addEventListener("scroll", suivi, { passive: true });
    suivi();

    const requete = (q: string) => (typeof window.matchMedia === "function" ? window.matchMedia(q) : { matches: false });
    const ordinateur = requete(ORDINATEUR);
    const reduit = requete("(prefers-reduced-motion: reduce)");
    let enCours = false;
    let fin = 0;

    const glisser = (cible: number) => {
      const depart = window.scrollY;
      const ecart = cible - depart;
      if (Math.abs(ecart) < 2) return;
      if (reduit.matches) {
        window.scrollTo(0, cible);
        return;
      }
      enCours = true;
      const t0 = performance.now();
      const pas = (t: number) => {
        const p = Math.min(1, (t - t0) / DUREE);
        window.scrollTo(0, depart + ecart * adoucir(p));
        if (p < 1) requestAnimationFrame(pas);
        else {
          enCours = false;
          fin = performance.now();
        }
      };
      requestAnimationFrame(pas);
    };

    // Partie dont le haut est en haut de l'écran (à 4 px près)
    const courante = () => sections().find((s) => Math.abs(s.getBoundingClientRect().top) <= 4) ?? null;
    // Étapes une par une : vrai si un coup de molette a fait entrer une carte (rien d'autre ne bouge)
    let finPas = 0;
    const avancerEtape = (): boolean => {
      const s = courante();
      if (!s?.dataset.etapes || s.dataset.pas === undefined) return false;
      const total = Number(s.dataset.etapes);
      const pas = Number(s.dataset.pas);
      if (pas >= total) return false;
      s.dataset.pas = String(pas + 1);
      finPas = performance.now();
      return true;
    };
    // En arrivant sur une partie à étapes par le haut, ses cartes attendent la molette ; ailleurs, tout est montré
    const preparer = (cible: number, sens: 1 | -1) => {
      for (const s of sections()) {
        if (!s.dataset.etapes) continue;
        const haut = s.getBoundingClientRect().top + window.scrollY;
        if (sens === 1 && Math.abs(haut - cible) < 4) s.dataset.pas = "0";
        else delete s.dataset.pas;
      }
    };

    // Renvoie la position où aller, ou null pour laisser le défilement normal (partie plus haute que l'écran)
    const destination = (sens: 1 | -1): number | null => {
      const liste = sections();
      const h = window.innerHeight;
      const y = window.scrollY;
      const haut = (s: HTMLElement) => s.getBoundingClientRect().top + y;
      const i = liste.findIndex((s) => haut(s) <= y + 4 && haut(s) + s.offsetHeight > y + 4);
      if (i < 0) {
        // Avant la première partie (l'en-tête) : la première partie
        if (liste.length && y < haut(liste[0])) return sens === 1 ? haut(liste[0]) : null;
        return null;
      }
      const s = liste[i];
      const bas = haut(s) + s.offsetHeight;
      if (sens === 1 && bas - (y + h) > 4) return null;
      if (sens === -1 && y - haut(s) > 4) return null;
      const voisine = liste[i + sens];
      if (!voisine) return sens === -1 ? 0 : null;
      // En remontant vers une partie haute, on arrive sur son bas
      return sens === -1 ? Math.max(haut(voisine), haut(voisine) + voisine.offsetHeight - h) : haut(voisine);
    };

    const molette = (e: WheelEvent) => {
      if (!ordinateur.matches || e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      const sens = e.deltaY > 0 ? 1 : -1;
      if (enCours || performance.now() - fin < 350) {
        e.preventDefault();
        return;
      }
      if (Math.abs(e.deltaY) < 4) return;
      if (sens === 1 && performance.now() - finPas < 600) {
        e.preventDefault();
        return;
      }
      if (sens === 1 && avancerEtape()) {
        e.preventDefault();
        return;
      }
      const cible = destination(sens);
      if (cible === null) return;
      e.preventDefault();
      preparer(cible, sens);
      glisser(cible);
    };

    const clavier = (e: KeyboardEvent) => {
      if (!ordinateur.matches || e.altKey || e.ctrlKey || e.metaKey) return;
      const cible = e.target as HTMLElement | null;
      if (cible?.closest("input, textarea, select, [contenteditable], summary, button, video")) return;
      const sens = ["PageDown", "ArrowDown"].includes(e.key) || (e.key === " " && !e.shiftKey) ? 1 : ["PageUp", "ArrowUp"].includes(e.key) || (e.key === " " && e.shiftKey) ? -1 : 0;
      if (!sens) return;
      if (!enCours && sens === 1 && avancerEtape()) {
        e.preventDefault();
        return;
      }
      const ou = enCours ? null : destination(sens);
      if (ou === null) return;
      e.preventDefault();
      preparer(ou, sens);
      glisser(ou);
    };

    window.addEventListener("wheel", molette, { passive: false });
    window.addEventListener("keydown", clavier);
    return () => {
      delete racine.dataset.diapos;
      arrivees.disconnect();
      window.removeEventListener("scroll", suivi);
      window.removeEventListener("wheel", molette);
      window.removeEventListener("keydown", clavier);
    };
  }, []);

  if (parties.length < 2) return null;
  return (
    <nav aria-label="Parties de l’accueil" className="dia-points">
      <ol>
        {parties.map((p, i) => (
          <li key={p.id}>
            <a href={`#${p.id}`} aria-current={i === active ? "true" : undefined}>
              <span className="sr-only">{p.nom}</span>
              <span aria-hidden="true" className="dia-point-nom">
                {p.nom}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
