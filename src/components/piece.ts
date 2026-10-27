// La pièce de troc, logo de Trokéo : ses mesures, partagées par la 3D de l'accueil (scene3d.ts) et le
// favicon dessiné à plat (src/app/icon.svg, testé pour rester identique dans __tests__/icones.test.ts).
// Unités de la scène 3D, y vers le haut.

export const PIECE = {
  rayon: 1.35,
  epaisseur: 0.36,
  arrondi: 0.13, // arrondi de la tranche
  rayonFilet: 1.08, // filet qui fait le tour de la face
  epaisseurFilet: 0.035,
  // Flèche vers la droite, centrée sur l'origine ; la seconde est la même, retournée
  fleche: [[-0.62, -0.08], [0.3, -0.08], [0.3, -0.24], [0.66, 0], [0.3, 0.24], [0.3, 0.08], [-0.62, 0.08]] as [number, number][],
  biseauFleche: 0.025, // le biseau élargit le contour de la flèche
  hauteurFleches: 0.27, // la flèche du haut est montée de 0,27, celle du bas descendue d'autant
};
