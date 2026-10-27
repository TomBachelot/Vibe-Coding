import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

// La vraie scène (Three.js, WebGL) ne tourne pas dans jsdom : on la remplace par un espion.
const scene = { mettreEnPause: vi.fn(), changerCouleurs: vi.fn(), arreter: vi.fn() };
const demarrerScene = vi.fn<(canvas: HTMLCanvasElement, options: unknown) => typeof scene>(() => scene);
vi.mock("../src/components/scene3d", () => ({ demarrerScene }));

import Fond3D from "../src/components/Fond3D";
import { ecrirePause } from "../src/lib/mouvement";
import { ecrireTheme } from "../src/lib/theme";

const getContextOrigine = HTMLCanvasElement.prototype.getContext;

function simulerAppareil({ webgl = true, mouvementReduit = false, economieDonnees = false } = {}) {
  if (webgl) {
    Object.assign(window, { WebGLRenderingContext: function WebGLRenderingContext() {} });
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ getExtension: () => null })) as never;
  }
  window.matchMedia = vi.fn((requete: string) => ({
    matches: requete.includes("reduce") ? mouvementReduit : false,
    media: requete,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as never;
  Object.defineProperty(navigator, "connection", { value: { saveData: economieDonnees }, configurable: true });
}

beforeEach(() => {
  localStorage.clear();
  demarrerScene.mockClear();
  scene.mettreEnPause.mockClear();
  scene.arreter.mockClear();
});

afterEach(() => {
  cleanup();
  HTMLCanvasElement.prototype.getContext = getContextOrigine;
  delete (window as { WebGLRenderingContext?: unknown }).WebGLRenderingContext;
});

async function rendre() {
  let resultat!: ReturnType<typeof render>;
  await act(async () => {
    resultat = render(<Fond3D />);
  });
  return resultat;
}

describe("fond 3D de l'accueil", () => {
  test("le canvas est décoratif : masqué aux lecteurs d'écran", async () => {
    simulerAppareil();
    const { container } = await rendre();
    expect(container.querySelector("canvas")?.getAttribute("aria-hidden")).toBe("true");
  });

  test("sans WebGL, la 3D n'est pas chargée et rien ne casse", async () => {
    simulerAppareil({ webgl: false });
    const { container } = await rendre();
    expect(demarrerScene).not.toHaveBeenCalled();
    expect(container.querySelector("canvas")).not.toBeNull();
  });

  test("en mode « économie de données », la 3D n'est pas chargée", async () => {
    simulerAppareil({ economieDonnees: true });
    await rendre();
    expect(demarrerScene).not.toHaveBeenCalled();
  });

  test("avec WebGL, la scène démarre en mouvement", async () => {
    simulerAppareil();
    await rendre();
    await vi.waitFor(() => expect(demarrerScene).toHaveBeenCalled());
    expect(demarrerScene.mock.calls[0][1]).toEqual({ mouvementReduit: false, enPause: false });
  });

  test("si l'appareil demande moins de mouvement, la scène est figée", async () => {
    simulerAppareil({ mouvementReduit: true });
    await rendre();
    await vi.waitFor(() => expect(demarrerScene).toHaveBeenCalled());
    expect(demarrerScene.mock.calls[0][1]).toEqual({ mouvementReduit: true, enPause: false });
  });

  test("le bouton pause arrête et relance la scène", async () => {
    simulerAppareil();
    await rendre();
    await vi.waitFor(() => expect(demarrerScene).toHaveBeenCalled());
    act(() => ecrirePause(true));
    expect(scene.mettreEnPause).toHaveBeenLastCalledWith(true);
    act(() => ecrirePause(false));
    expect(scene.mettreEnPause).toHaveBeenLastCalledWith(false);
  });

  test("changer de thème recolore les objets sans relancer la scène (pas de clignement)", async () => {
    simulerAppareil();
    await rendre();
    await vi.waitFor(() => expect(demarrerScene).toHaveBeenCalled());
    scene.changerCouleurs.mockClear();
    act(() => ecrireTheme("clair"));
    await vi.waitFor(() => expect(scene.changerCouleurs).toHaveBeenCalledTimes(1));
    act(() => ecrireTheme("sombre"));
    await vi.waitFor(() => expect(scene.changerCouleurs).toHaveBeenCalledTimes(2));
    expect(demarrerScene).toHaveBeenCalledTimes(1);
  });

  test("après avoir quitté la page, un changement de thème ne touche plus la scène", async () => {
    simulerAppareil();
    const { unmount } = await rendre();
    await vi.waitFor(() => expect(demarrerScene).toHaveBeenCalled());
    unmount();
    scene.changerCouleurs.mockClear();
    ecrireTheme("clair");
    await new Promise((r) => setTimeout(r, 20));
    expect(scene.changerCouleurs).not.toHaveBeenCalled();
  });

  test("quitter la page arrête la scène (batterie, mémoire)", async () => {
    simulerAppareil();
    const { unmount } = await rendre();
    await vi.waitFor(() => expect(demarrerScene).toHaveBeenCalled());
    unmount();
    expect(scene.arreter).toHaveBeenCalled();
  });

  test("si la scène plante au démarrage, la page reste complète", async () => {
    simulerAppareil();
    demarrerScene.mockImplementationOnce(() => {
      throw new Error("WebGL indisponible");
    });
    const { container } = await rendre();
    await vi.waitFor(() => expect(demarrerScene).toHaveBeenCalled());
    expect(container.querySelector("canvas")?.classList.contains("fond-3d-pret")).toBe(false);
  });
});
