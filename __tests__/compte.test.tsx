import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { Suspense } from "react";

// Cookies de la requête et Supabase simulés : on vérifie quand la session est lue, et ce que l'en-tête montre
let cookiesRequete: { name: string; value: string }[] = [];
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => cookiesRequete }) }));
// Comme pendant une vraie visite : connection() laisse passer (hors d'une requête, Next la refuse)
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));
const getClaims = vi.fn();
const creerClientServeur = vi.fn(async () => ({ auth: { getClaims } }));
vi.mock("../src/lib/supabase/serveur", () => ({ creerClientServeur: () => creerClientServeur() }));

import { lireCompte, type Compte } from "../src/lib/compte";
import { CompteEntete, CompteMenuMobile } from "../src/components/MenuCompte";

beforeEach(() => {
  cookiesRequete = [];
  getClaims.mockReset();
  creerClientServeur.mockClear();
  getClaims.mockResolvedValue({ data: { claims: { sub: "u1", user_metadata: { prenom: "Léa" } } }, error: null });
});
afterEach(cleanup);

describe("lire le compte connecté (serveur)", () => {
  test("sans cookie de session, Supabase n'est jamais appelé : visiteur", async () => {
    expect(await lireCompte()).toBeNull();
    expect(creerClientServeur).not.toHaveBeenCalled();
  });

  test("session valide : le prénom, et rien d'autre (ni email, ni identifiant)", async () => {
    cookiesRequete = [{ name: "sb-pcskebjfnmyqedocflmm-auth-token", value: "x" }];
    expect(await lireCompte()).toEqual({ prenom: "Léa" });
  });

  test("session refusée par Supabase (jeton faux ou expiré) : visiteur", async () => {
    cookiesRequete = [{ name: "sb-pcskebjfnmyqedocflmm-auth-token", value: "faux" }];
    getClaims.mockResolvedValue({ data: null, error: new Error("invalid JWT") });
    expect(await lireCompte()).toBeNull();
  });

  test("Supabase injoignable : visiteur, jamais de page blanche", async () => {
    cookiesRequete = [{ name: "sb-pcskebjfnmyqedocflmm-auth-token", value: "x" }];
    getClaims.mockRejectedValue(new TypeError("fetch failed"));
    expect(await lireCompte()).toBeNull();
  });

  test("prénom absent : « Mon compte »", async () => {
    cookiesRequete = [{ name: "sb-pcskebjfnmyqedocflmm-auth-token", value: "x" }];
    getClaims.mockResolvedValue({ data: { claims: { sub: "u1", user_metadata: {} } }, error: null });
    expect(await lireCompte()).toEqual({ prenom: "Mon compte" });
  });
});

async function afficher(element: (compte: Promise<Compte | null>) => React.ReactNode, compte: Compte | null) {
  const promesse = Promise.resolve(compte);
  await act(async () => {
    render(<Suspense fallback={<p>attente</p>}>{element(promesse)}</Suspense>);
  });
}

describe("en-tête sur ordinateur", () => {
  test("visiteur : « Se connecter », vers la connexion", async () => {
    await afficher((c) => <CompteEntete compte={c} />, null);
    expect(screen.getByRole("link", { name: "Se connecter" }).getAttribute("href")).toBe("/connexion");
  });

  test("connecté : un bouton avec le prénom ouvre un petit menu avec « Se déconnecter »", async () => {
    await afficher((c) => <CompteEntete compte={c} />, { prenom: "Léa" });
    expect(screen.queryByRole("link", { name: "Se connecter" })).toBeNull();
    const menu = document.querySelector("details.menu-compte") as HTMLElement;
    expect(menu).not.toBeNull();
    expect(menu.querySelector("summary")?.textContent).toContain("Léa");
    const bouton = within(menu).getByRole("button", { name: "Se déconnecter" });
    const formulaire = bouton.closest("form")!;
    // Un vrai envoi (POST), jamais un simple lien : un lien préchargé pourrait déconnecter tout seul
    expect(formulaire.getAttribute("method")).toBe("post");
    expect(formulaire.getAttribute("action")).toBe("/auth/deconnexion");
  });

  test("un prénom piégé s'affiche comme du texte", async () => {
    await afficher((c) => <CompteEntete compte={c} />, { prenom: "<img src=x onerror=alert(1)>" });
    expect(document.querySelector("details.menu-compte img")).toBeNull();
    expect(document.querySelector("details.menu-compte summary")?.textContent).toContain("<img");
  });
});

describe("menu du téléphone", () => {
  test("visiteur : « Se connecter »", async () => {
    await afficher((c) => <CompteMenuMobile compte={c} />, null);
    expect(screen.getByRole("link", { name: "Se connecter" }).getAttribute("href")).toBe("/connexion");
  });

  test("connecté : le prénom et « Se déconnecter » (envoi POST)", async () => {
    await afficher((c) => <CompteMenuMobile compte={c} />, { prenom: "Léa" });
    expect(screen.queryByRole("link", { name: "Se connecter" })).toBeNull();
    expect(screen.getByText("Léa")).toBeDefined();
    const formulaire = screen.getByRole("button", { name: "Se déconnecter" }).closest("form")!;
    expect(formulaire.getAttribute("method")).toBe("post");
    expect(formulaire.getAttribute("action")).toBe("/auth/deconnexion");
  });
});
