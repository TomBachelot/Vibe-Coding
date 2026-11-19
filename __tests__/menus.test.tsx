import { afterEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

// Menus (07/11) ; « Comment ça marche » fusionnée dans l'accueil le 19/11 (sa page n'existe plus)
vi.mock("../src/lib/compte", () => ({ lireCompte: async () => null }));
vi.mock("../src/components/BadgeNotifications", () => ({ default: () => null }));

import nextConfig from "../next.config";
import FermetureMenus from "../src/components/FermetureMenus";
import MenuMobile from "../src/components/MenuMobile";

afterEach(cleanup);

describe("« Comment ça marche » fusionnée dans l'accueil (19/11)", () => {
  test("l'ancienne adresse mène à la section de l'accueil (liens partagés, favoris)", async () => {
    expect(await nextConfig.redirects?.()).toEqual([{ source: "/comment-ca-marche", destination: "/accueil#comment-ca-marche", permanent: true }]);
  });

  test("le menu du téléphone mène à la section de l'accueil", () => {
    render(<MenuMobile />);
    expect(screen.getByRole("link", { name: "Comment ça marche" }).getAttribute("href")).toBe("/accueil#comment-ca-marche");
  });
});

describe("les menus se referment d'un clic ailleurs ou avec Échap", () => {
  const menus = () =>
    render(
      <>
        <FermetureMenus />
        <details className="menu-mobile" open>
          <summary>Menu</summary>
          <button type="button">Annonces</button>
        </details>
        <p>Ailleurs</p>
      </>,
    );

  test("un clic dans le menu le laisse ouvert ; un clic ailleurs le referme", async () => {
    const { container } = menus();
    await act(async () => {});
    const menu = container.querySelector("details")!;
    fireEvent.pointerDown(screen.getByText("Annonces"));
    expect(menu.open).toBe(true);
    fireEvent.pointerDown(screen.getByText("Ailleurs"));
    expect(menu.open).toBe(false);
  });

  test("Échap referme le menu et rend le focus à son bouton", async () => {
    const { container } = menus();
    await act(async () => {});
    fireEvent.keyDown(document, { key: "Escape" });
    expect(container.querySelector("details")!.open).toBe(false);
    expect(document.activeElement?.tagName).toBe("SUMMARY");
  });
});

describe("menu du téléphone, une fois connecté", () => {
  test("le prénom mène au profil (pas de « Mon profil » en plus), puis Mes demandes et « Se déconnecter »", async () => {
    const { CompteMenuMobile } = await import("../src/components/MenuCompte");
    const compte = Promise.resolve({ prenom: "Tom" });
    await act(async () => {
      render(<CompteMenuMobile compte={compte} />);
    });
    const liens = screen.getAllByRole("link");
    expect(liens.map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Mon profil : Tom", "/profil"],
      ["Mes demandes", "/demandes"],
    ]);
    expect(screen.getByRole("button", { name: "Se déconnecter" })).toBeDefined();
  });
});
