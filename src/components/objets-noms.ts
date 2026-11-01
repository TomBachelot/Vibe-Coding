// Objets 3D des pages de l'appli (aperçu, fiche, décor) : noms, correspondance avec les catégories et animation.
// Sans Three.js : ce fichier est chargé avec la page, la scène (scene-objets.ts) seulement quand elle sert.
import type { Categorie } from "../lib/annonces";

export type NomObjet = "piece" | "appareilPhoto" | "lecture" | "ordinateur" | "bulle" | "cle" | "voiture";

// Position dans le canvas (x, y de -1 à 1, du centre vers les bords) et taille (part de la hauteur du canvas)
export type ObjetPlace = { nom: NomObjet; x: number; y: number; taille: number; angle?: number };

// Les objets de l'accueil (design/CHARTE.md, « Direction ») ; la bulle de discussion pour Community management
export const OBJET_DE_CATEGORIE: Record<Categorie, NomObjet> = {
  photo: "appareilPhoto",
  video: "lecture",
  dev: "ordinateur",
  "community-management": "bulle",
  "logement-coloc": "cle",
  covoiturage: "voiture",
  autre: "piece",
};

// Moins de 5 s : un mouvement qui démarre seul et s'arrête avant 5 s n'a pas besoin de bouton pause (WCAG 2.2.2)
export const DUREE_ANIMATION = 4.5;
const ENTREE = 0.7;

// Entrée en « rebond » (dépasse un peu sa taille puis revient), sans dépendance
function rebond(p: number) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2;
}

// État d'un objet à l'instant t (secondes) : il grandit, flotte un peu, puis se pose et s'immobilise.
// rang décale les objets d'un même canvas. statique : mouvement réduit ou pause choisie, posé tout de suite.
export function etatAnime(t: number, rang: number, statique: boolean): { echelle: number; dy: number; angle: number } {
  if (statique || t >= DUREE_ANIMATION) return { echelle: 1, dy: 0, angle: 0 };
  const debut = rang * 0.12;
  const p = Math.min(Math.max((t - debut) / ENTREE, 0), 1);
  const echelle = p <= 0 ? 0 : p >= 1 ? 1 : rebond(p);
  // Flottement qui s'éteint en douceur jusqu'à la fin de l'animation
  const reste = 1 - t / DUREE_ANIMATION;
  const amorti = reste * reste;
  return { echelle, dy: Math.sin(t * 2.2 + rang) * 0.12 * amorti, angle: Math.sin(t * 1.6 + rang * 1.3) * 0.35 * amorti };
}
