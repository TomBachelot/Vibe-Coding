import { afterEach, describe, expect, test } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import CarteEtape from "../src/components/accueil/CarteEtape";
import { ETAPES } from "../src/components/etapes";

// « Comment ça marche » (19/11) : chaque étape est une carte qui se retourne ; le dos donne 3 points concrets.
afterEach(cleanup);

const carte = () => render(<ol>{<CarteEtape {...ETAPES[1]} rang={1} />}</ol>);

describe("cartes qui se retournent", () => {
  test("chaque étape a une phrase et 3 détails ; les phrases courtes de la landing et des pages de compte ne changent pas", () => {
    expect(ETAPES.map((e) => e.texte)).toEqual(["Ce que tu sais faire, ou ce que tu cherches.", "Demande le contact sur une annonce qui t’intéresse.", "Après accord, chacun voit les coordonnées de l’autre."]);
    for (const e of ETAPES) expect(e.details).toHaveLength(3);
  });

  test("au clavier ou au toucher : le bouton retourne la carte, son état est annoncé, et le dos devient lisible", () => {
    const { container } = carte();
    const bouton = screen.getByRole("button", { name: "Détail de l’étape « Demande »" });
    const dos = document.getElementById(bouton.getAttribute("aria-controls")!)!;
    expect(bouton.getAttribute("aria-expanded")).toBe("false");
    expect(dos.getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(bouton);
    expect(bouton.getAttribute("aria-expanded")).toBe("true");
    expect(dos.hasAttribute("aria-hidden")).toBe(false);
    expect(container.querySelector(".ep-etape-recto")?.getAttribute("aria-hidden")).toBe("true");
    expect(dos.textContent).toContain("500 caractères au plus");
    fireEvent.click(bouton);
    expect(bouton.getAttribute("aria-expanded")).toBe("false");
  });
});

describe("à la souris (12/12) : la carte suit le survol et le focus, un clic ne la fige plus", () => {
  test("survol et focus la retournent, elle revient seule ; le clic ne change rien", () => {
    const avant = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q.includes("hover: hover"), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    try {
      const { container } = carte();
      const bouton = screen.getByRole("button", { name: "Détail de l’étape « Demande »" });
      const etape = container.querySelector(".ep-etape")!;
      fireEvent.mouseEnter(etape);
      expect(bouton.getAttribute("aria-expanded")).toBe("true");
      fireEvent.click(bouton);
      expect(bouton.getAttribute("aria-expanded")).toBe("true");
      fireEvent.mouseLeave(etape);
      expect(bouton.getAttribute("aria-expanded")).toBe("false");
      fireEvent.focus(bouton);
      expect(bouton.getAttribute("aria-expanded")).toBe("true");
      fireEvent.blur(bouton);
      expect(bouton.getAttribute("aria-expanded")).toBe("false");
    } finally {
      window.matchMedia = avant;
    }
  });
});
