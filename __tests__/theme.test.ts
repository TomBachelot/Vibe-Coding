import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SCRIPT_THEME, abonnerTheme, ecrireTheme, lireTheme } from "../src/lib/theme";

// Réglage clair/sombre de l'appareil, que le test peut changer en pleine visite
function simulerAppareil(clair: boolean) {
  const ecouteurs: (() => void)[] = [];
  const requete = {
    matches: clair,
    media: "(prefers-color-scheme: light)",
    addEventListener: (_: string, f: () => void) => ecouteurs.push(f),
    removeEventListener: vi.fn(),
  };
  window.matchMedia = vi.fn(() => requete) as never;
  return {
    changer(nouveau: boolean) {
      requete.matches = nouveau;
      ecouteurs.forEach((f) => f());
    },
  };
}

// Le script de <head>, tel que le navigateur l'exécute avant le premier affichage
function chargerPage() {
  new Function(SCRIPT_THEME)();
}

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("thème clair ou sombre", () => {
  test("première visite : le thème suit le réglage clair de l'appareil", () => {
    simulerAppareil(true);
    chargerPage();
    expect(document.documentElement.dataset.theme).toBe("clair");
  });

  test("première visite : le thème suit le réglage sombre de l'appareil", () => {
    simulerAppareil(false);
    chargerPage();
    expect(document.documentElement.dataset.theme).toBe("sombre");
  });

  test("un choix mémorisé l'emporte sur le réglage de l'appareil", () => {
    simulerAppareil(true);
    localStorage.setItem("trokeo-theme", "sombre");
    chargerPage();
    expect(document.documentElement.dataset.theme).toBe("sombre");
  });

  test("une valeur mémorisée inconnue est ignorée : le réglage de l'appareil s'applique", () => {
    simulerAppareil(true);
    localStorage.setItem("trokeo-theme", "<script>");
    chargerPage();
    expect(document.documentElement.dataset.theme).toBe("clair");
  });

  test("stockage bloqué (navigation privée stricte) : pas d'erreur, le réglage de l'appareil s'applique", () => {
    simulerAppareil(true);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("bloqué");
    });
    expect(chargerPage).not.toThrow();
    expect(document.documentElement.dataset.theme).toBe("clair");
  });

  test("sans choix, le site suit l'appareil qui change de réglage pendant la visite", () => {
    const appareil = simulerAppareil(false);
    chargerPage();
    appareil.changer(true);
    expect(document.documentElement.dataset.theme).toBe("clair");
    appareil.changer(false);
    expect(document.documentElement.dataset.theme).toBe("sombre");
  });

  test("après un choix, le réglage de l'appareil ne change plus le thème", () => {
    const appareil = simulerAppareil(false);
    chargerPage();
    ecrireTheme("clair");
    appareil.changer(false);
    expect(document.documentElement.dataset.theme).toBe("clair");
  });

  test("choisir un thème l'affiche aussitôt et le mémorise sur l'appareil", () => {
    ecrireTheme("clair");
    expect(document.documentElement.dataset.theme).toBe("clair");
    expect(localStorage.getItem("trokeo-theme")).toBe("clair");
    ecrireTheme("sombre");
    expect(document.documentElement.dataset.theme).toBe("sombre");
    expect(localStorage.getItem("trokeo-theme")).toBe("sombre");
  });

  test("choisir un thème marche même si le stockage est bloqué", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("bloqué");
    });
    expect(() => ecrireTheme("clair")).not.toThrow();
    expect(document.documentElement.dataset.theme).toBe("clair");
  });

  test("le thème lu est celui affiché ; sans thème posé, c'est le sombre", () => {
    expect(lireTheme()).toBe("sombre");
    document.documentElement.dataset.theme = "clair";
    expect(lireTheme()).toBe("clair");
  });

  test("les abonnés sont prévenus de chaque changement, du bouton comme de l'appareil", async () => {
    const appareil = simulerAppareil(false);
    chargerPage();
    const prevenir = vi.fn();
    const desabonner = abonnerTheme(prevenir);
    appareil.changer(true);
    await vi.waitFor(() => expect(prevenir).toHaveBeenCalledTimes(1));
    ecrireTheme("sombre");
    await vi.waitFor(() => expect(prevenir).toHaveBeenCalledTimes(2));
    desabonner();
    ecrireTheme("clair");
    await new Promise((r) => setTimeout(r, 20));
    expect(prevenir).toHaveBeenCalledTimes(2);
  });

  test("le script est posé dans <head> du layout, avant le premier affichage", () => {
    const layout = readFileSync(join(__dirname, "../src/app/layout.tsx"), "utf8");
    expect(layout).toMatch(/<head>\s*<script\s+dangerouslySetInnerHTML=\{\{\s*__html:\s*SCRIPT_THEME\s*\}\}\s*\/>\s*<\/head>/);
    // Le script change <html> avant React : React doit garder ce que le script a posé
    expect(layout).toMatch(/<html[^>]*suppressHydrationWarning/);
  });
});
