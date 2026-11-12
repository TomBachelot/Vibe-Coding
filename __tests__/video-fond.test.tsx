import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import VideoFond from "../src/components/accueil/VideoFond";

// Vidéos de l'accueil (12/11) : décoratives, muettes, lues seulement à l'écran, avec un bouton pause (WCAG 2.2.2) ;
// rien ne démarre si l'appareil demande moins de mouvement.
let reduit = false;
let visible: ((entrees: { isIntersecting: boolean }[]) => void) | null = null;
const lire = vi.fn(() => Promise.resolve());
const arreter = vi.fn();

beforeEach(() => {
  reduit = false;
  visible = null;
  lire.mockClear();
  arreter.mockClear();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(lire);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(arreter);
  vi.stubGlobal("matchMedia", (requete: string) => ({ matches: reduit && requete.includes("reduce"), media: requete, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(rappel: (entrees: { isIntersecting: boolean }[]) => void) {
        visible = rappel;
      }
      observe() {}
      disconnect() {
        visible = null;
      }
    },
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function afficher() {
  render(<VideoFond src="/videos/essai.mp4" poster="/videos/essai.webp" etiquette="une vidéo d'essai" />);
  return { video: document.querySelector("video") as HTMLVideoElement, bouton: screen.getByRole("button", { name: "Mettre en pause la vidéo : une vidéo d'essai" }) };
}

describe("vidéo de fond", () => {
  test("décorative : muette, en boucle, sans son ni lecture automatique, hors du parcours clavier, avec une image d'attente", () => {
    const { video } = afficher();
    expect(video.muted).toBe(true);
    expect(video.loop).toBe(true);
    expect(video.hasAttribute("playsinline")).toBe(true);
    expect(video.hasAttribute("autoplay")).toBe(false);
    expect(video.getAttribute("aria-hidden")).toBe("true");
    expect(video.getAttribute("tabindex")).toBe("-1");
    expect(video.getAttribute("poster")).toBe("/videos/essai.webp");
  });

  test("lue quand elle arrive à l'écran, arrêtée quand elle en sort", () => {
    afficher();
    act(() => visible?.([{ isIntersecting: true }]));
    expect(lire).toHaveBeenCalledTimes(1);
    act(() => visible?.([{ isIntersecting: false }]));
    expect(arreter).toHaveBeenCalled();
  });

  test("le bouton pause garde son nom et annonce son état ; une pause choisie tient même si la vidéo revient à l'écran", () => {
    const { bouton } = afficher();
    act(() => visible?.([{ isIntersecting: true }]));
    expect(bouton.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(bouton);
    expect(bouton.getAttribute("aria-pressed")).toBe("true");
    expect(arreter).toHaveBeenCalled();
    lire.mockClear();
    act(() => visible?.([{ isIntersecting: true }]));
    expect(lire).not.toHaveBeenCalled();
    fireEvent.click(bouton);
    expect(bouton.getAttribute("aria-pressed")).toBe("false");
    expect(lire).toHaveBeenCalledTimes(1);
  });

  test("mouvement réduit : la vidéo ne démarre jamais seule, l'image d'attente reste", () => {
    reduit = true;
    const { bouton } = afficher();
    expect(bouton.getAttribute("aria-pressed")).toBe("true");
    act(() => visible?.([{ isIntersecting: true }]));
    expect(lire).not.toHaveBeenCalled();
  });
});

describe("vidéo calme", () => {
  test("la vitesse demandée est appliquée (0,8 sur l'accueil)", () => {
    render(<VideoFond src="/videos/essai.mp4" etiquette="une vidéo d'essai" vitesse={0.8} />);
    const video = document.querySelector("video") as HTMLVideoElement;
    expect(video.playbackRate).toBe(0.8);
    expect(video.defaultPlaybackRate).toBe(0.8);
  });
});
