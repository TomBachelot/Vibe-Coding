import { afterEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";

// Page « Comment ça marche » et fermeture des menus (07/11)
vi.mock("../src/lib/compte", () => ({ lireCompte: async () => null }));
vi.mock("../src/components/BadgeNotifications", () => ({ default: () => null }));

import Page, { metadata } from "../src/app/comment-ca-marche/page";
import FermetureMenus from "../src/components/FermetureMenus";

afterEach(cleanup);

describe("page « Comment ça marche »", () => {
  test("titre, puis les 3 étapes dans l'ordre, chacune avec son titre et sa phrase", () => {
    expect(metadata.title).toBe("Comment ça marche");
    render(<Page />);
    expect(screen.getByRole("heading", { level: 1, name: "Comment ça marche" })).toBeDefined();
    const titres = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(titres).toEqual(["Publie", "Demande", "Échange"]);
    expect(screen.getByText("Après accord, chacun voit les coordonnées de l’autre.")).toBeDefined();
  });

  test("les 6 campus de l'ESP, en information seulement (rien de cliquable) ; puis créer un compte ou voir les annonces", () => {
    render(<Page />);
    expect(screen.getByRole("heading", { level: 2, name: "6 campus ESP" })).toBeDefined();
    const campus = within(screen.getByRole("list", { name: "Campus de l’ESP" }));
    expect(campus.getAllByRole("listitem").map((li) => li.querySelector(".tuile-campus-nom")?.textContent)).toEqual(["Paris", "Lyon", "Bordeaux", "Toulouse", "Nantes", "Lille"]);
    expect(campus.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByRole("link", { name: "Créer mon compte" }).getAttribute("href")).toBe("/inscription");
    expect(screen.getAllByRole("link", { name: "Voir les annonces" }).at(-1)?.getAttribute("href")).toBe("/annonces");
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
