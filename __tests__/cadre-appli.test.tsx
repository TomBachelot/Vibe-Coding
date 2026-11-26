import { afterEach, describe, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, render, screen, within } from "@testing-library/react";

// Le compte est simulé : on teste le cadre des écrans de l'appli (bandeau pleine largeur, navigation, feuille)
let compte: { prenom: string } | null = { prenom: "Léa" };
vi.mock("../src/lib/compte", () => ({ lireCompte: async () => compte }));

import CadreAppli from "../src/components/CadreAppli";

afterEach(() => {
  cleanup();
  compte = { prenom: "Léa" };
});

async function rendre(props: Partial<React.ComponentProps<typeof CadreAppli>> = {}) {
  let r!: ReturnType<typeof render>;
  await act(async () => {
    r = render(
      <CadreAppli {...props}>
        <p>contenu</p>
      </CadreAppli>,
    );
  });
  return r;
}

describe("cadre des écrans de l'appli", () => {
  test("un bandeau sur toute la largeur (logo, navigation, soleil/lune, compte), puis le contenu sur la feuille", async () => {
    const { container } = await rendre({ titre: "Publier une annonce", sousTitre: "Lance-toi.", actif: "publier" });
    expect(screen.getByRole("link", { name: "Trokéo, accueil" }).getAttribute("href")).toBe("/accueil");
    expect(screen.getByRole("heading", { level: 1, name: "Publier une annonce" })).toBeDefined();
    expect(screen.getByText("Lance-toi.")).toBeDefined();
    const feuille = container.querySelector("main.feuille")!;
    expect(within(feuille as HTMLElement).getByText("contenu")).toBeDefined();
    // Plus d'écran partagé : rien n'est rangé en deux colonnes égales
    expect(container.innerHTML).not.toMatch(/grid-cols-2|panneau-inscription/);
  });

  test("la page active est signalée dans la navigation (aria-current), sur ordinateur comme sur téléphone", async () => {
    await rendre({ actif: "publier" });
    const liens = within(screen.getByRole("navigation", { name: "Navigation principale" })).getAllByRole("link", { name: "Publier une annonce" });
    expect(liens.length).toBe(1);
    expect(liens[0].getAttribute("aria-current")).toBe("page");
    expect(screen.getAllByRole("link", { name: "Annonces" })[0].getAttribute("aria-current")).toBeNull();
  });

  test("téléphone : la barre du bas de la maquette (Annonces, +, Demandes, Profil), à portée du pouce", async () => {
    await rendre({ actif: "demandes" });
    const barre = screen.getByRole("navigation", { name: "Navigation de l’appli" });
    const liens = within(barre).getAllByRole("link");
    expect(liens.map((a) => a.getAttribute("href"))).toEqual(["/annonces", "/annonces/publier", "/demandes", "/profil"]);
    expect(liens.map((a) => a.textContent?.trim())).toEqual(["Annonces", "Publier une annonce", "Demandes", "Profil"]);
    expect(within(barre).getByRole("link", { name: "Demandes" }).getAttribute("aria-current")).toBe("page");
  });

  test("ordinateur : Mes demandes dans la navigation ; une action principale peut se placer à côté du titre", async () => {
    await rendre({ titre: "Annonces", action: <button type="button">Publier</button> });
    const nav = screen.getByRole("navigation", { name: "Navigation principale" });
    expect(within(nav).getByRole("link", { name: "Mes demandes" }).getAttribute("href")).toBe("/demandes");
    expect(screen.getByRole("button", { name: "Publier" }).closest(".action-bandeau")).not.toBeNull();
  });

  test("sans titre (fiche), pas de grand titre dans le bandeau : le titre est celui de l'annonce", async () => {
    await rendre();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  test("décor 3D facultatif, décoratif et réservé à l'ordinateur", async () => {
    const { container } = await rendre({ decor: [{ nom: "piece", x: 0, y: 0, taille: 0.5 }] });
    const decor = container.querySelector(".decor-bandeau")!;
    expect(decor.querySelector("canvas")?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("transitions entre écrans", () => {
  test("le contenu de la page glisse à l'entrée et à la sortie (ViewTransition), rien pour une simple mise à jour, mouvement réduit respecté", () => {
    const code = readFileSync(join(__dirname, "../src/components/CadreAppli.tsx"), "utf8");
    expect(code).toMatch(/<ViewTransition enter="glisse-entree" exit="glisse-sortie" default="none">/);
    const charte = readFileSync(join(__dirname, "../src/app/globals.css"), "utf8");
    expect(charte).toMatch(/::view-transition-new\(\.glisse-entree\)/);
    expect(charte).toMatch(/::view-transition-old\(\.glisse-sortie\)/);
    expect(charte).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*::view-transition-new\(\*\)[\s\S]*animation: none !important/);
  });
});

describe("téléphone : menu partout, barre du bas une fois connecté (07/11)", () => {
  test("connecté : le menu en haut à droite et la barre du bas", async () => {
    await rendre({ actif: "annonces" });
    expect(screen.getByText("Menu").closest("details")?.className).toContain("menu-mobile");
    expect(screen.getByRole("navigation", { name: "Navigation de l’appli" })).toBeDefined();
  });

  test("visiteur : le menu reste, la barre du bas disparaît", async () => {
    compte = null;
    await rendre({ actif: "annonces" });
    expect(screen.getByText("Menu").closest("details")?.className).toContain("menu-mobile");
    expect(screen.queryByRole("navigation", { name: "Navigation de l’appli" })).toBeNull();
  });
});

