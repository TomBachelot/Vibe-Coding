import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

// Les actions serveur (Supabase) ne sont pas lancées ici : on teste l'écran
vi.mock("../src/app/connexion/actions", () => ({ seConnecter: vi.fn() }));
vi.mock("../src/app/auth/confirmer/actions", () => ({ activerCompte: vi.fn(), renvoyerEmail: vi.fn() }));

import * as page from "../src/app/connexion/page";
import FormulaireConnexion from "../src/app/connexion/FormulaireConnexion";
import type { EtatConnexion } from "../src/lib/connexion";
import type { EtatRenvoi } from "../src/lib/activation";

type Action = (etat: EtatConnexion, donnees: FormData) => Promise<EtatConnexion>;
type Renvoyer = (etat: EtatRenvoi, donnees: FormData) => Promise<EtatRenvoi>;

afterEach(cleanup);

function afficher(action: Action = vi.fn(), renvoyer: Renvoyer = vi.fn(), suite = "/") {
  return render(<FormulaireConnexion action={action} renvoyer={renvoyer} suite={suite} />);
}

async function envoyer(action: Action, champs: { email?: string; motDePasse?: string } = {}) {
  afficher(action);
  if (champs.email !== undefined) fireEvent.change(screen.getByLabelText("Email"), { target: { value: champs.email } });
  if (champs.motDePasse !== undefined) fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: champs.motDePasse } });
  await act(async () => {
    fireEvent.submit(screen.getByRole("button", { name: "Se connecter" }).closest("form")!);
  });
}

describe("page de connexion", () => {
  test("titre d'onglet « Connexion », dans le cadre des écrans du compte (logo, soleil/lune, panneau vert)", () => {
    expect(page.metadata.title).toBe("Connexion");
    // Le cadre (EcranCompte) est testé avec la page d'activation ; ici, la page s'en sert et lit l'adresse dans un Suspense
    const code = readFileSync(join(__dirname, "../src/app/connexion/page.tsx"), "utf8");
    expect(code).toMatch(/<EcranCompte>/);
    expect(code).toMatch(/<Suspense/);
  });

  test("le formulaire : titre, email et mot de passe avec leur libellé visible, et le bon remplissage automatique", () => {
    afficher();
    expect(screen.getByRole("heading", { level: 1, name: "Se connecter" })).toBeDefined();
    const email = screen.getByLabelText("Email") as HTMLInputElement;
    const mdp = screen.getByLabelText("Mot de passe") as HTMLInputElement;
    expect(email.type).toBe("email");
    expect(email.autocomplete).toBe("email");
    expect(mdp.type).toBe("password");
    expect(mdp.autocomplete).toBe("current-password");
  });

  test("« Afficher » montre le mot de passe, puis le cache", () => {
    afficher();
    const mdp = screen.getByLabelText("Mot de passe") as HTMLInputElement;
    const bouton = screen.getByRole("button", { name: /Afficher/ });
    fireEvent.click(bouton);
    expect(mdp.type).toBe("text");
    expect(bouton.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(bouton);
    expect(mdp.type).toBe("password");
  });

  test("liens : mot de passe oublié, créer un compte, confidentialité", () => {
    afficher();
    expect(screen.getByRole("link", { name: "Mot de passe oublié ?" }).getAttribute("href")).toBe("/mot-de-passe-oublie");
    expect(screen.getByRole("link", { name: "Créer mon compte" }).getAttribute("href")).toBe("/inscription");
    expect(screen.getByRole("link", { name: "Confidentialité" }).getAttribute("href")).toBe("/confidentialite");
  });

  test("en revenant d'un changement de mot de passe : « Ton mot de passe est changé », annoncé", () => {
    render(<FormulaireConnexion action={vi.fn()} renvoyer={vi.fn()} suite="/" motDePasseChange />);
    expect(screen.getByRole("status").textContent).toContain("Ton mot de passe est changé");
    cleanup();
    afficher();
    expect(screen.queryByText(/Ton mot de passe est changé/)).toBeNull();
  });

  test("la page lit le retour d'un changement de mot de passe dans l'adresse", () => {
    expect(readFileSync(join(__dirname, "../src/app/connexion/page.tsx"), "utf8")).toMatch(/"mot-de-passe"\] === "change"/);
  });

  test("la page d'origine part avec le formulaire, sans être affichée", () => {
    const { container } = afficher(vi.fn(), vi.fn(), "/annonces");
    const cache = container.querySelector('input[type="hidden"][name="suite"]') as HTMLInputElement;
    expect(cache.value).toBe("/annonces");
  });

  test("erreurs sous chaque champ, reliées au champ, et le curseur va sur la première", async () => {
    const action = vi.fn(async () => ({ statut: "saisie" as const, email: "", erreurs: { email: "Indique ton email.", motDePasse: "Indique ton mot de passe." } }));
    await envoyer(action);
    const email = screen.getByLabelText("Email");
    expect(screen.getByText("Indique ton email.")).toBeDefined();
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(email.getAttribute("aria-describedby")).toContain(screen.getByText("Indique ton email.").id);
    expect(document.activeElement).toBe(email);
  });

  test("identifiants refusés : message annoncé, l'email reste, le mot de passe est à retaper", async () => {
    const action = vi.fn(async () => ({ statut: "saisie" as const, email: "lea@mail-esd.com", message: "Email ou mot de passe incorrect." }));
    await envoyer(action, { email: "lea@mail-esd.com", motDePasse: "faux" });
    expect(screen.getByRole("alert").textContent).toContain("Email ou mot de passe incorrect.");
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("lea@mail-esd.com");
    expect((screen.getByLabelText("Mot de passe") as HTMLInputElement).value).toBe("");
  });

  test("compte pas encore activé : bouton « Renvoyer l'email », puis la réponse s'affiche", async () => {
    const action = vi.fn(async () => ({ statut: "saisie" as const, email: "lea@mail-esd.com", message: "Ton compte n’est pas encore activé.", nonActive: true }));
    const renvoyer = vi.fn(async () => ({ statut: "envoye" as const, message: "Si un compte attend d’être activé pour cette adresse, un nouvel email part." }));
    afficher(action, renvoyer);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "lea@mail-esd.com" } });
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "Trokeo-2026!" } });
    await act(async () => {
      fireEvent.submit(screen.getByRole("button", { name: "Se connecter" }).closest("form")!);
    });
    const renvoi = screen.getByRole("button", { name: "Renvoyer l’email" });
    await act(async () => {
      fireEvent.click(renvoi);
    });
    expect(renvoyer).toHaveBeenCalledTimes(1);
    const donnees = (renvoyer.mock.calls[0] as unknown as [EtatRenvoi, FormData])[1];
    expect(donnees.get("email")).toBe("lea@mail-esd.com");
    expect(screen.getByRole("status").textContent).toContain("un nouvel email part");
  });

  test("pendant l'envoi, le bouton est désactivé et dit ce qui se passe", async () => {
    let finir: (e: EtatConnexion) => void = () => {};
    const action = vi.fn(() => new Promise<EtatConnexion>((r) => (finir = r)));
    afficher(action);
    await act(async () => {
      fireEvent.submit(screen.getByRole("button", { name: "Se connecter" }).closest("form")!);
    });
    const bouton = screen.getByRole("button", { name: "Connexion en cours…" }) as HTMLButtonElement;
    expect(bouton.disabled).toBe(true);
    await act(async () => finir({ statut: "saisie" }));
  });

  test("réseau coupé (l'action ne répond pas) : message clair, jamais de page blanche", async () => {
    const action = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    await envoyer(action, { email: "lea@mail-esd.com", motDePasse: "x" });
    expect(screen.getByRole("alert").textContent).toContain("vérifie ta connexion");
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("lea@mail-esd.com");
  });

  test("à la charte des feuilles : mêmes classes que l'inscription, aucune couleur réservée à la feuille blanche", () => {
    const { container } = afficher();
    expect(container.querySelector("form.form-compact")).not.toBeNull();
    expect(container.querySelectorAll(".champ").length).toBe(2);
    expect(container.querySelectorAll(".btn-citron")).toHaveLength(1);
    const code = readFileSync(join(__dirname, "../src/app/connexion/FormulaireConnexion.tsx"), "utf8");
    expect(code).not.toMatch(/\b(text-texte-doux|text-encre|text-vert|bg-blanc|bg-surface-douce|border-bordure(-forte)?)\b/);
  });
});
