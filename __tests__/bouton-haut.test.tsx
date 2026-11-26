import { afterEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import BoutonHaut from "../src/components/BoutonHaut";

// Bouton « Revenir en haut » (26/11) : caché en haut de page, visible après un écran de défilement, et il ramène
// tout en haut (saut immédiat si l'appareil demande moins de mouvement).
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const defiler = (y: number) =>
  act(() => {
    Object.defineProperty(window, "scrollY", { value: y, configurable: true });
    window.dispatchEvent(new Event("scroll"));
  });

describe("revenir en haut", () => {
  test("caché en haut de la page, ni lu ni atteignable au clavier", () => {
    defiler(0);
    render(<BoutonHaut />);
    const bouton = screen.getByRole("button", { hidden: true });
    expect(bouton.hasAttribute("data-visible")).toBe(false);
    expect(bouton.getAttribute("aria-hidden")).toBe("true");
    expect(bouton.getAttribute("tabindex")).toBe("-1");
  });

  test("visible après un écran de défilement, avec un nom clair", () => {
    render(<BoutonHaut />);
    defiler(window.innerHeight + 50);
    const bouton = screen.getByRole("button", { name: "Revenir en haut de la page" });
    expect(bouton.hasAttribute("data-visible")).toBe(true);
    expect(bouton.getAttribute("tabindex")).toBe("0");
  });

  test("mouvement réduit : un clic ramène tout de suite en haut", () => {
    Object.defineProperty(window, "matchMedia", { configurable: true, value: (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }) });
    const aller = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(<BoutonHaut />);
    defiler(3000);
    fireEvent.click(screen.getByRole("button", { name: "Revenir en haut de la page" }));
    expect(aller).toHaveBeenCalledWith(0, 0);
  });
});
