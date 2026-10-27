// Règles de rendu de la 3D de l'accueil, sans carte graphique pour pouvoir les tester
// (__tests__/rendu3d.test.ts).

// Au-delà de 50 ms par image (moins de 20 images par seconde), l'appareil peine : on fige la scène.
export const IMAGE_TROP_LENTE_MS = 50;
// Les premières images sont lentes partout (le téléphone envoie les formes à sa puce graphique) : elles ne
// comptent pas. On juge ensuite sur la durée médiane, que quelques à-coups isolés ne faussent pas.
export const IMAGES_DE_CHAUFFE = 10;
export const IMAGES_MESUREES = 30;
// L'image d'essai, avant le démarrage, n'arrête tout que si elle est vraiment très lente (moins de 4 images par seconde)
const ESSAI_TROP_LENT_MS = 250;

// null tant que les images de chauffe et les images mesurées ne sont pas toutes passées
export function doitFiger(durees: number[]): boolean | null {
  if (durees.length < IMAGES_DE_CHAUFFE + IMAGES_MESUREES) return null;
  const mesurees = durees.slice(IMAGES_DE_CHAUFFE, IMAGES_DE_CHAUFFE + IMAGES_MESUREES).sort((a, b) => a - b);
  const mediane = (mesurees[IMAGES_MESUREES / 2 - 1] + mesurees[IMAGES_MESUREES / 2]) / 2;
  return mediane > IMAGE_TROP_LENTE_MS;
}

export function essaiTropLent(dureeMs: number): boolean {
  return dureeMs > ESSAI_TROP_LENT_MS;
}

// Sur ordinateur, les objets se placent d'après la position du texte à l'écran. On attend donc qu'il soit à sa
// place définitive : polices chargées et apparition terminée (le texte monte de 18 px en 0,7 s). Sinon les
// objets, placés trop bas, remontaient au recalage. Les animations sans fin (reflet, bulles) ne sont pas attendues.
type DocumentTexte = {
  fonts?: { ready: Promise<unknown> };
  getAnimations?: () => { finished: Promise<unknown> }[];
};
export function texteEnPlace(doc: DocumentTexte): Promise<void> {
  const apparitions = (doc.getAnimations?.() ?? []).filter((a) => "animationName" in a && a.animationName === "apparition");
  return Promise.all([doc.fonts?.ready, ...apparitions.map((a) => a.finished.catch(() => undefined))]).then(() => undefined);
}

// Redonner une taille à un canvas, même identique, efface son image (norme HTML) : les objets clignotaient.
// On ne change donc la taille de dessin que si elle change vraiment (null sinon).
export type Taille = { largeur: number; hauteur: number };
export function tailleDeDessin(largeur: number, hauteur: number, actuelle: Taille | null): Taille | null {
  const nouvelle = { largeur: Math.max(1, Math.round(largeur)), hauteur: Math.max(1, Math.round(hauteur)) };
  return actuelle && actuelle.largeur === nouvelle.largeur && actuelle.hauteur === nouvelle.hauteur ? null : nouvelle;
}
