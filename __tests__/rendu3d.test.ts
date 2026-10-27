import { describe, expect, test } from "vitest";
import { IMAGES_DE_CHAUFFE, IMAGES_MESUREES, doitFiger, essaiTropLent, tailleDeDessin, texteEnPlace } from "../src/components/rendu3d";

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

describe("rendu 3D : placer les objets une fois le texte à sa place (sinon ils remontent au chargement)", () => {
  const unInstant = () => new Promise((fin) => setTimeout(fin, 0));

  test("on attend la fin de l'apparition du texte, sans attendre les animations sans fin (reflet)", async () => {
    let finir = () => {};
    const apparition = { animationName: "apparition", finished: new Promise<void>((fin) => (finir = fin)) };
    const reflet = { animationName: "reflet", finished: new Promise<void>(() => {}) };
    const document = { fonts: { ready: Promise.resolve() }, getAnimations: () => [apparition, reflet] };
    let enPlace = false;
    const attente = texteEnPlace(document).then(() => (enPlace = true));
    await unInstant();
    expect(enPlace).toBe(false);
    finir();
    await attente;
    expect(enPlace).toBe(true);
  });

  test("on attend aussi le chargement des polices, qui change la taille du mot", async () => {
    let charger = () => {};
    const document = { fonts: { ready: new Promise<void>((fin) => (charger = fin)) }, getAnimations: () => [] };
    let enPlace = false;
    const attente = texteEnPlace(document).then(() => (enPlace = true));
    await unInstant();
    expect(enPlace).toBe(false);
    charger();
    await attente;
    expect(enPlace).toBe(true);
  });

  test("une apparition interrompue, ou un navigateur sans ces outils, ne bloque jamais la 3D", async () => {
    const interrompue = { animationName: "apparition", finished: Promise.reject(new Error("interrompue")) };
    await expect(texteEnPlace({ fonts: { ready: Promise.resolve() }, getAnimations: () => [interrompue] })).resolves.toBeUndefined();
    await expect(texteEnPlace({})).resolves.toBeUndefined();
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
