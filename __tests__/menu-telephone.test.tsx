import { afterEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

// Menu du téléphone en plein écran (12/12) : posé dans <body>, hors de l'en-tête (Safari le coupait au bas de
// l'en-tête et le premier bloc passait devant) ; fenêtre de dialogue accessible ; il se referme proprement.
vi.mock("../src/lib/compte", () => ({ lireCompte: async () => null }));

import FermetureMenus from "../src/components/FermetureMenus";
import MenuMobile from "../src/components/MenuMobile";

afterEach(cleanup);

async function ouvrir() {
  const rendu = render(
    <>
      <FermetureMenus />
      <header className="bandeau-appli">
        <MenuMobile />
      </header>
      <p>Ailleurs</p>
    </>,
  );
  await act(async () => {});
  const details = rendu.container.querySelector("details.menu-mobile") as HTMLDetailsElement;
  await act(async () => {
    details.open = true;
    details.dispatchEvent(new Event("toggle"));
  });
  return { ...rendu, details };
}

describe("menu du téléphone en plein écran", () => {
  test("fermé, rien n'est affiché ; ouvert, une fenêtre « Menu » posée directement dans <body>, hors de l'en-tête", async () => {
    const { container, details } = await ouvrir();
    const fenetre = screen.getByRole("dialog", { name: "Menu" });
    expect(fenetre.getAttribute("aria-modal")).toBe("true");
    expect(fenetre.parentElement).toBe(document.body);
    expect(container.querySelector("header")!.contains(fenetre)).toBe(false);
    const liens = within(fenetre).getAllByRole("link").map((l) => l.textContent);
    expect(liens).toEqual(expect.arrayContaining(["Accueil", "Annonces", "Se connecter", "Mentions légales", "Confidentialité"]));
    // Le focus est sur « Fermer », la page ne défile pas derrière
    expect(document.activeElement).toBe(within(fenetre).getByRole("button", { name: "Fermer le menu" }));
    expect(document.documentElement.style.overflow).toBe("hidden");
    await act(async () => {
      details.open = false;
      details.dispatchEvent(new Event("toggle"));
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.documentElement.style.overflow).toBe("");
  });

  test("un appui dans le menu le laisse ouvert ; la croix le referme", async () => {
    const { details } = await ouvrir();
    fireEvent.pointerDown(within(screen.getByRole("dialog")).getByRole("link", { name: "Annonces" }));
    expect(details.open).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Fermer le menu" }));
    expect(details.open).toBe(false);
  });

  test("Échap le referme et rend le focus au bouton du menu", async () => {
    const { details } = await ouvrir();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(details.open).toBe(false);
    expect(document.activeElement?.tagName).toBe("SUMMARY");
  });

  test("suivre un lien referme le menu", async () => {
    const { details } = await ouvrir();
    const lien = within(screen.getByRole("dialog")).getByRole("link", { name: "Mentions légales" });
    lien.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(lien);
    await waitFor(() => expect(details.open).toBe(false));
  });
});

describe("bouton flottant du menu (12/12)", () => {
  test("posé dans <body>, hors de l'en-tête ; il ouvre le même menu en plein écran", async () => {
    const { container, details } = await ouvrir();
    await act(async () => {
      details.open = false;
      details.dispatchEvent(new Event("toggle"));
    });
    const flottant = document.body.querySelector<HTMLButtonElement>(".menu-flottant")!;
    expect(flottant.parentElement).toBe(document.body);
    expect(container.querySelector("header")!.contains(flottant)).toBe(false);
    expect(flottant.getAttribute("aria-label")).toBe("Menu");
    await act(async () => {
      fireEvent.click(flottant);
      details.dispatchEvent(new Event("toggle"));
    });
    expect(details.open).toBe(true);
    expect(screen.getByRole("dialog", { name: "Menu" })).toBeDefined();
  });
});
