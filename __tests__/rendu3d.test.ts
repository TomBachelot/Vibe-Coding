import { describe, expect, test } from "vitest";
import { IMAGES_DE_CHAUFFE, IMAGES_MESUREES, doitFiger, essaiTropLent, tailleDeDessin } from "../src/components/rendu3d";

// Durées d'images (en ms) : n images de chauffe, puis les images mesurées
const images = (chauffe: number, mesuree: number, n = IMAGES_MESUREES) => [...Array(IMAGES_DE_CHAUFFE).fill(chauffe), ...Array(n).fill(mesuree)];

describe("rendu 3D : ne figer la scène que si l'appareil peine vraiment", () => {
  test("rien n'est décidé tant que les images de chauffe et les images mesurées ne sont pas passées", () => {
    expect(doitFiger(images(16, 16, IMAGES_MESUREES - 1))).toBeNull();
  });

  test("un appareil fluide (60 images par seconde) garde l'animation", () => {
    expect(doitFiger(images(16, 16))).toBe(false);
  });

  test("des premières images lentes (envoi des formes à la puce graphique, sur téléphone) ne figent plus la scène", () => {
    expect(doitFiger(images(200, 20))).toBe(false);
  });

  test("quelques à-coups isolés ne figent pas la scène", () => {
    const durees = images(16, 16);
    durees[IMAGES_DE_CHAUFFE + 3] = 300;
    durees[IMAGES_DE_CHAUFFE + 9] = 180;
    expect(doitFiger(durees)).toBe(false);
  });

  test("un appareil qui peine (moins de 20 images par seconde) fige la scène", () => {
    expect(doitFiger(images(16, 80))).toBe(true);
  });

  test("l'image d'essai n'empêche le démarrage que si elle est vraiment très lente", () => {
    expect(essaiTropLent(120)).toBe(false);
    expect(essaiTropLent(400)).toBe(true);
  });
});

describe("rendu 3D : ne jamais vider la zone 3D pour rien (cause du clignement)", () => {
  test("même taille : on ne touche à rien, car redonner une taille à un canvas efface son image", () => {
    expect(tailleDeDessin(390, 586, { largeur: 390, hauteur: 586 })).toBeNull();
  });

  test("taille changée : la nouvelle taille est appliquée", () => {
    expect(tailleDeDessin(390, 520, { largeur: 390, hauteur: 586 })).toEqual({ largeur: 390, hauteur: 520 });
    expect(tailleDeDessin(390, 586, null)).toEqual({ largeur: 390, hauteur: 586 });
  });

  test("les tailles sont arrondies au pixel et jamais nulles", () => {
    expect(tailleDeDessin(390.4, 585.6, { largeur: 390, hauteur: 586 })).toBeNull();
    expect(tailleDeDessin(0, 0, null)).toEqual({ largeur: 1, hauteur: 1 });
  });
});
