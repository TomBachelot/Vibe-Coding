import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import BoutonPause from "../src/components/BoutonPause";

const NOM = "Mettre les animations en pause";

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.mouvement;
});
afterEach(cleanup);

describe("bouton pause des animations (WCAG 2.2.2)", () => {
  test("a un nom constant et annonce son état (non enfoncé au départ)", () => {
    render(<BoutonPause />);
    const bouton = screen.getByRole("button", { name: NOM });
    expect(bouton.getAttribute("aria-pressed")).toBe("false");
  });

  test("un clic met tout en pause, un second relance", () => {
    render(<BoutonPause />);
    const bouton = screen.getByRole("button", { name: NOM });

    fireEvent.click(bouton);
    expect(bouton.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.dataset.mouvement).toBe("pause");

    fireEvent.click(bouton);
    expect(bouton.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.dataset.mouvement).toBeUndefined();
  });

  test("le choix est mémorisé sur l'appareil", () => {
    render(<BoutonPause />);
    fireEvent.click(screen.getByRole("button", { name: NOM }));
    expect(localStorage.getItem("trokeo-pause")).toBe("oui");
    fireEvent.click(screen.getByRole("button", { name: NOM }));
    expect(localStorage.getItem("trokeo-pause")).toBeNull();
  });

  test("une pause mémorisée est reprise à l'ouverture de la page", async () => {
    localStorage.setItem("trokeo-pause", "oui");
    await act(async () => {
      render(<BoutonPause />);
    });
    expect(screen.getByRole("button", { name: NOM }).getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.dataset.mouvement).toBe("pause");
  });

  test("les boutons du téléphone et de l'ordinateur restent d'accord", () => {
    render(
      <>
        <BoutonPause />
        <BoutonPause />
      </>,
    );
    const [premier, second] = screen.getAllByRole("button", { name: NOM });
    fireEvent.click(premier);
    expect(second.getAttribute("aria-pressed")).toBe("true");
  });

  test("est caché quand l'appareil demande moins de mouvement (rien ne bouge alors)", () => {
    render(<BoutonPause />);
    expect(screen.getByRole("button", { name: NOM }).className).toContain("motion-reduce:hidden");
  });
});
