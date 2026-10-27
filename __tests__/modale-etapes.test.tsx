import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import ModaleEtapes from "../src/components/ModaleEtapes";
import { ETAPES } from "../src/components/etapes";

// jsdom ne connaît pas encore showModal : on reproduit ce que fait le navigateur (ouvrir, fermer, événement close)
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(cleanup);

const ouvrir = () => fireEvent.click(screen.getByRole("button", { name: "Comment ça marche" }));

describe("fenêtre « Comment ça marche » (ordinateur)", () => {
  test("fermée au départ : seul le bouton est là", () => {
    render(<ModaleEtapes />);
    expect(screen.getByRole("button", { name: "Comment ça marche" }).getAttribute("aria-haspopup")).toBe("dialog");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("le bouton ouvre la fenêtre : les 3 étapes expliquées, puis « Créer mon compte »", () => {
    render(<ModaleEtapes />);
    ouvrir();
    const fenetre = screen.getByRole("dialog", { name: "Comment ça marche" });
    const etapes = within(fenetre).getAllByRole("listitem").map((li) => li.textContent);
    expect(etapes).toHaveLength(3);
    ETAPES.forEach((etape, i) => {
      expect(etapes[i]).toContain(etape.titre);
      expect(etapes[i]).toContain(etape.texte);
    });
    expect(within(fenetre).getByRole("link", { name: "Créer mon compte" }).getAttribute("href")).toBe("/inscription");
  });

  test("« Fermer » referme la fenêtre et rend la main au bouton qui l'a ouverte", () => {
    render(<ModaleEtapes />);
    ouvrir();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Comment ça marche" }));
  });

  test("Échap (le navigateur ferme la fenêtre et envoie « close ») la referme aussi", () => {
    render(<ModaleEtapes />);
    ouvrir();
    fireEvent(screen.getByRole("dialog"), new Event("close"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("un clic sur le fond sombre referme la fenêtre, un clic dans la feuille non", () => {
    render(<ModaleEtapes />);
    ouvrir();
    const fenetre = screen.getByRole("dialog");
    fireEvent.click(within(fenetre).getAllByRole("listitem")[0]);
    expect(screen.queryByRole("dialog")).not.toBeNull();
    fireEvent.click(fenetre);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("étapes « Comment ça marche » : un seul texte pour le téléphone et la fenêtre", () => {
  test("3 étapes dans l'ordre : Publie, Demande, Échange, chacune expliquée en une phrase", () => {
    expect(ETAPES.map((e) => e.titre)).toEqual(["Publie", "Demande", "Échange"]);
    expect(ETAPES.map((e) => e.numero)).toEqual(["01", "02", "03"]);
    for (const etape of ETAPES) expect(etape.texte).toMatch(/^[A-ZÀ-Ý].*\.$/);
  });
});
