import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";

// La vraie scène (Three.js, WebGL) ne tourne pas dans jsdom : on la remplace par un espion.
const scene = { pret: Promise.resolve(), remplacer: vi.fn(), changerCouleurs: vi.fn(), arreter: vi.fn() };
const demarrerObjets = vi.fn<(canvas: HTMLCanvasElement, options: { objets: unknown; statique: boolean }) => typeof scene>(() => scene);
vi.mock("../src/components/scene-objets", () => ({ demarrerObjets }));

import Objets3D from "../src/components/Objets3D";
import IconeCategorie from "../src/components/IconeCategorie";
import { DUREE_ANIMATION, OBJET_DE_CATEGORIE, etatAnime } from "../src/components/objets-noms";
import { CATEGORIES } from "../src/lib/annonces";
import { ecrirePause } from "../src/lib/mouvement";

const getContextOrigine = HTMLCanvasElement.prototype.getContext;

function simulerAppareil({ webgl = true, mouvementReduit = false } = {}) {
  if (webgl) {
    Object.assign(window, { WebGLRenderingContext: function WebGLRenderingContext() {} });
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ getExtension: () => null })) as never;
  }
  window.matchMedia = vi.fn((requete: string) => ({ matches: requete.includes("reduce") ? mouvementReduit : false, media: requete, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as never;
  // Pas d'attente « au repos » dans les tests
  Object.assign(window, { requestIdleCallback: (f: () => void) => (f(), 1), cancelIdleCallback: () => {} });
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  HTMLCanvasElement.prototype.getContext = getContextOrigine;
  delete (window as { WebGLRenderingContext?: unknown }).WebGLRenderingContext;
});

const UN = [{ nom: "appareilPhoto" as const, x: 0, y: 0, taille: 0.7 }];

async function rendre(objets = UN) {
  let r!: ReturnType<typeof render>;
  await act(async () => {
    r = render(
      <Objets3D objets={objets} className="vignette">
        <span>repli</span>
      </Objets3D>,
    );
  });
  return r;
}

describe("objets 3D des pages (aperçu, fiche, décor)", () => {
  test("chaque catégorie a son objet ; « Autre » prend la pièce de troc", () => {
    expect(OBJET_DE_CATEGORIE).toEqual({
      photo: "appareilPhoto",
      video: "lecture",
      dev: "ordinateur",
      "community-management": "bulle",
      "logement-coloc": "cle",
      covoiturage: "voiture",
      autre: "piece",
    });
    for (const c of CATEGORIES) expect(OBJET_DE_CATEGORIE[c.id]).toBeDefined();
  });

  test("l'objet apparaît en grandissant, bouge un peu, puis s'immobilise avant 5 s (WCAG 2.2.2, sans bouton pause)", () => {
    expect(DUREE_ANIMATION).toBeLessThan(5);
    expect(etatAnime(0, 0, false).echelle).toBe(0);
    expect(etatAnime(0.35, 0, false).echelle).toBeGreaterThan(0.5);
    const fin = etatAnime(DUREE_ANIMATION, 0, false);
    expect(fin).toEqual({ echelle: 1, dy: 0, angle: 0 });
    expect(etatAnime(DUREE_ANIMATION + 10, 2, false)).toEqual(fin);
    // Pendant l'animation, il flotte
    expect(Math.abs(etatAnime(2, 0, false).dy) + Math.abs(etatAnime(2, 0, false).angle)).toBeGreaterThan(0);
  });

  test("mouvement réduit ou animations en pause : l'objet est posé directement, immobile", () => {
    expect(etatAnime(0, 0, true)).toEqual({ echelle: 1, dy: 0, angle: 0 });
    expect(etatAnime(1, 3, true)).toEqual({ echelle: 1, dy: 0, angle: 0 });
  });

  test("le canvas est décoratif ; le repli (icône) reste affiché tant que la 3D n'est pas prête", async () => {
    simulerAppareil({ webgl: false });
    const { container } = await rendre();
    expect(container.querySelector("canvas")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByText("repli")).toBeDefined();
    expect(demarrerObjets).not.toHaveBeenCalled();
  });

  test("avec WebGL : la scène démarre avec les objets demandés, animée", async () => {
    simulerAppareil();
    const { container } = await rendre();
    expect(demarrerObjets).toHaveBeenCalledTimes(1);
    expect(demarrerObjets.mock.calls[0][1]).toEqual({ objets: UN, statique: false });
    expect(container.firstElementChild?.getAttribute("data-pret")).toBe("true");
  });

  test("mouvement réduit, ou pause choisie sur l'accueil : scène statique", async () => {
    simulerAppareil({ mouvementReduit: true });
    await rendre();
    expect(demarrerObjets.mock.calls[0][1]).toMatchObject({ statique: true });
    cleanup();
    vi.clearAllMocks();
    simulerAppareil();
    ecrirePause(true);
    await rendre();
    expect(demarrerObjets.mock.calls[0][1]).toMatchObject({ statique: true });
    ecrirePause(false);
  });

  test("changer d'objet (autre catégorie) ne recrée pas la scène : l'objet est remplacé", async () => {
    simulerAppareil();
    const { rerender } = await rendre();
    const autres = [{ nom: "cle" as const, x: 0, y: 0, taille: 0.7 }];
    await act(async () => {
      rerender(
        <Objets3D objets={autres} className="vignette">
          <span>repli</span>
        </Objets3D>,
      );
    });
    expect(demarrerObjets).toHaveBeenCalledTimes(1);
    expect(scene.remplacer).toHaveBeenCalledWith(autres);
  });

  test("la scène est arrêtée quand la page change", async () => {
    simulerAppareil();
    const { unmount } = await rendre();
    unmount();
    expect(scene.arreter).toHaveBeenCalled();
  });
});

describe("icônes de catégorie", () => {
  test("une icône par catégorie, décorative (le nom est écrit à côté)", () => {
    for (const c of CATEGORIES) {
      const { container } = render(<IconeCategorie categorie={c.id} />);
      const svg = container.querySelector("svg");
      expect(svg, c.id).not.toBeNull();
      expect(svg?.getAttribute("aria-hidden")).toBe("true");
      expect(svg?.getAttribute("data-categorie")).toBe(c.id);
      cleanup();
    }
  });
});
