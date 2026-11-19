import { afterEach, describe, expect, test } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import Home from "../src/app/page";

afterEach(cleanup);

function adresse(lien: HTMLElement): string | null {
  return lien.getAttribute("href");
}

describe("page d'accueil", () => {
  test("affiche l'accroche « Troque tes talents. »", () => {
    render(<Home />);
    expect(screen.getByText("Troque tes talents.")).toBeDefined();
  });

  test("le mot géant TROKÉO est décoratif, masqué aux lecteurs d'écran", () => {
    const { container } = render(<Home />);
    const mot = container.querySelector(".mot-geant");
    expect(mot?.textContent).toBe("TROKÉO");
    expect(mot?.getAttribute("aria-hidden")).toBe("true");
  });

  test("une seule action principale en citron : « Créer mon compte », vers l'inscription", () => {
    const { container } = render(<Home />);
    const citrons = container.querySelectorAll(".btn-citron");
    expect(citrons).toHaveLength(1);
    expect(citrons[0].textContent).toContain("Créer mon compte");
    expect(adresse(screen.getByRole("link", { name: "Créer mon compte" }))).toBe("/inscription");
  });

  test("« Voir les annonces » (et « Annonces » du menu du téléphone) mènent à la liste des annonces", () => {
    render(<Home />);
    expect(adresse(screen.getByRole("link", { name: "Voir les annonces" }))).toBe("/annonces");
    const annonces = screen.getAllByRole("link", { name: "Annonces" });
    expect(annonces.length).toBeGreaterThan(0);
    for (const lien of annonces) expect(adresse(lien)).toBe("/annonces");
  });

  test("« Se connecter » et « J’ai déjà un compte » mènent à la connexion", () => {
    render(<Home />);
    const connexions = [
      ...screen.getAllByRole("link", { name: "Se connecter" }),
      screen.getByRole("link", { name: "J’ai déjà un compte" }),
    ];
    for (const lien of connexions) expect(adresse(lien)).toBe("/connexion");
  });

  test("le logo ramène à l'accueil", () => {
    render(<Home />);
    expect(adresse(screen.getByRole("link", { name: "Trokéo, accueil" }))).toBe("/");
  });

  test("l'accueil du téléphone tient sur un écran : plus de section « Comment ça marche » ; le menu mène à sa section de l'accueil complet (19/11)", () => {
    render(<Home />);
    expect(screen.queryByRole("list", { name: "Comment ça marche" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Comment ça marche" })).toBeNull();
    expect(screen.queryByText("Coordonnées cachées jusqu’à ton accord")).toBeNull();
    for (const lien of screen.getAllByRole("link", { name: "Comment ça marche" })) expect(adresse(lien)).toBe("/accueil#comment-ca-marche");
  });

  test("le menu du téléphone contient Accueil (l'accueil complet), Annonces, Comment ça marche, Se connecter, puis les pages légales", () => {
    render(<Home />);
    const menu = screen.getByText("Menu").closest("details");
    expect(menu).not.toBeNull();
    const liens = within(menu as HTMLElement).getAllByRole("link");
    expect(liens.map((lien) => lien.textContent)).toEqual(["Accueil", "Annonces", "Comment ça marche", "Se connecter", "Mentions légales", "Confidentialité"]);
    expect(adresse(liens[0])).toBe("/accueil");
  });

  test("le pied de page mène aux mentions légales et à la confidentialité", () => {
    render(<Home />);
    const pied = screen.getByRole("contentinfo");
    expect(adresse(within(pied).getByRole("link", { name: "Mentions légales" }))).toBe("/mentions-legales");
    expect(adresse(within(pied).getByRole("link", { name: "Confidentialité" }))).toBe("/confidentialite");
  });

  test("le pied de page est réservé à l'ordinateur (sur téléphone, ses liens sont dans le menu)", () => {
    render(<Home />);
    const pied = screen.getByRole("contentinfo");
    expect(pied.className).toMatch(/(^| )hidden( |$)/);
    expect(pied.className).toContain("md:flex");
    for (const lien of within(pied).getAllByRole("link")) expect(lien.className).toContain("lien-jaune");
    expect(screen.getByRole("link", { name: "J’ai déjà un compte" }).className).toContain("lien-jaune");
  });

  test("sur ordinateur, la navigation propose « Comment ça marche », qui ouvre une fenêtre, et « Découvrir », vers l'accueil complet (« Annonces » ferait doublon avec « Voir les annonces »)", () => {
    render(<Home />);
    const navOrdinateur = screen.getAllByRole("navigation", { name: "Navigation principale" }).find((n) => n.className.includes("md:flex")) as HTMLElement;
    const liens = within(navOrdinateur).getAllByRole("link");
    expect(liens.map((l) => [l.textContent, adresse(l)])).toEqual([["Découvrir", "/accueil"]]);
    expect(liens[0].className).toContain("pilule-nav");
    expect(within(navOrdinateur).getByRole("button", { name: "Comment ça marche" }).getAttribute("aria-haspopup")).toBe("dialog");
  });

  test("propose un bouton pause des animations et un fond 3D décoratif", () => {
    const { container } = render(<Home />);
    expect(screen.getAllByRole("button", { name: "Mettre les animations en pause" }).length).toBeGreaterThan(0);
    expect(container.querySelector("canvas.fond-3d")?.getAttribute("aria-hidden")).toBe("true");
  });

  test("le bouton soleil/lune est dans l'en-tête : à gauche de « Se connecter » sur ordinateur, à côté du menu sur téléphone", () => {
    render(<Home />);
    const entete = screen.getByRole("banner");
    const bouton = within(entete).getByRole("button", { name: /Passer en thème/ });
    expect(bouton.classList.contains("btn-rond")).toBe(true);
    const suivants = [bouton.nextElementSibling, bouton.nextElementSibling?.nextElementSibling];
    expect(suivants[0]?.textContent).toBe("Se connecter");
    expect(suivants[1]?.tagName).toBe("DETAILS");
    // Téléphone : 8 px entre le bouton et le menu, pour que l'en-tête tienne à 320 px sans toucher le logo
    expect(bouton.parentElement?.className).toMatch(/(^| )gap-2( |$)/);
    expect(bouton.parentElement?.className).toMatch(/(^| )md:gap-3( |$)/);
  });

  test("les bulles de lumière sont décoratives", () => {
    const { container } = render(<Home />);
    const bulles = container.querySelector(".bulles");
    expect(bulles?.getAttribute("aria-hidden")).toBe("true");
    expect(bulles?.children).toHaveLength(2);
  });

  test("le pied de page est dans la carte verte, qui occupe tout l'écran", () => {
    const { container } = render(<Home />);
    const pied = screen.getByRole("contentinfo");
    expect(pied.closest(".carte-accueil")).not.toBeNull();
    expect(container.querySelector(".carte-accueil")?.classList.contains("plein-ecran")).toBe(true);
  });
});
