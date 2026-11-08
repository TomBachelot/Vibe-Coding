import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";

// Accueil complet (/accueil, 08/11) : la page d'accueil du site, pour un visiteur et pour un compte. La session,
// le campus, les annonces et le profil sont simulés ; les règles d'accès sont prouvées par les tests de la base.
type Session = { id: string; prenom: string } | null;
let session: Session = null;
let competences: string[] = [];
let lecture: { statut: "ok"; annonces: unknown[] } | { statut: "erreur" } = { statut: "ok", annonces: [] };

vi.mock("../src/lib/session", () => ({ lireSession: async () => session }));
vi.mock("../src/lib/compte", () => ({ lireCompte: async () => (session ? { prenom: session.prenom } : null) }));
vi.mock("../src/components/BadgeNotifications", () => ({ default: () => null }));
vi.mock("../src/lib/mon-campus", () => ({ lireMonCampus: async () => ({ statut: "ok", campus: "paris" }) }));
vi.mock("../src/app/annonces/lire-liste", () => ({ lireAnnonces: async () => lecture }));
vi.mock("../src/lib/supabase/serveur", () => ({
  creerClientServeur: async () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { competences }, error: null }) }) }) }),
  }),
}));

import Page, { metadata } from "../src/app/accueil/page";

const annonce = (n: number, titre = `Annonce ${n}`) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  type: n % 2 ? "propose" : "cherche",
  categorie: "photo",
  titre,
  description: "Je fais des photos de soirées avec mon reflex, retouches comprises.",
  cree_le: new Date().toISOString(),
  profils: { prenom: "Sam" },
});

async function afficher() {
  await act(async () => {
    render(<Page />);
  });
}

beforeEach(() => {
  session = null;
  competences = [];
  lecture = { statut: "ok", annonces: [] };
});

afterEach(cleanup);

describe("accueil complet (/accueil)", () => {
  test("toutes les sections, chacune avec son titre : annonces, étapes, univers, IA, protections, questions", async () => {
    await afficher();
    expect(metadata.title).toBe("Accueil");
    const titres = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    for (const attendu of ["Comment ça marche", "Sept univers", "Tes protections", "Questions fréquentes"]) expect(titres).toContain(attendu);
    expect(titres.some((t) => t?.startsWith("L’IA t’aide, tu décides"))).toBe(true);
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(expect.arrayContaining(["Publie", "Demande", "Échange"]));
  });

  test("visiteur : créer un compte ou se connecter, puis choisir un campus pour voir ses annonces", async () => {
    await afficher();
    const haut = within(screen.getByRole("region", { name: "Échange tes talents avec ton campus" }));
    expect(haut.getByRole("link", { name: /Créer mon compte/ }).getAttribute("href")).toBe("/inscription");
    expect(haut.getByRole("link", { name: "Se connecter" }).getAttribute("href")).toBe("/connexion?suite=%2Faccueil");
    const campus = within(screen.getByRole("list", { name: "Choisir un campus" })).getAllByRole("link");
    expect(campus.map((l) => l.getAttribute("href"))).toEqual(["paris", "lyon", "bordeaux", "toulouse", "nantes", "lille"].map((c) => `/annonces?campus=${c}`));
  });

  test("les 7 univers mènent à la liste filtrée ; les questions fréquentes s'ouvrent au clavier (details natifs)", async () => {
    await afficher();
    const univers = screen.getAllByRole("link").filter((l) => l.getAttribute("href")?.startsWith("/annonces?categorie="));
    expect(univers).toHaveLength(7);
    expect(document.querySelectorAll("details.faq-item")).toHaveLength(6);
    expect(screen.getByText("Qui peut s’inscrire ?").closest("summary")).not.toBeNull();
  });

  test("compte connecté : bonjour avec le prénom, raccourcis, et invitation à ajouter ses compétences", async () => {
    session = { id: "u1", prenom: "Sam" };
    await afficher();
    expect(screen.getByRole("heading", { level: 2, name: /Salut Sam/ })).toBeDefined();
    const raccourcis = within(screen.getByRole("list", { name: "Raccourcis" })).getAllByRole("link");
    expect(raccourcis.map((l) => l.getAttribute("href"))).toEqual(["/annonces/publier", "/demandes", "/profil/competences"]);
    expect(screen.getByText("Ajoute tes compétences")).toBeDefined();
    expect(screen.getByText(/campus de Paris/)).toBeDefined();
  });

  test("les 6 dernières annonces du campus au plus ; un titre « <script> » s'affiche comme du texte", async () => {
    session = { id: "u1", prenom: "Sam" };
    competences = ["Photo"];
    lecture = { statut: "ok", annonces: [annonce(1, "<script>alert(1)</script>"), ...[2, 3, 4, 5, 6, 7, 8].map((n) => annonce(n))] };
    await afficher();
    const liste = screen.getByRole("list", { name: "Dernières annonces" });
    expect(within(liste).getAllByRole("listitem")).toHaveLength(6);
    expect(screen.getByText("<script>alert(1)</script>")).toBeDefined();
    expect(document.querySelector("script:not([src])")?.textContent ?? "").not.toContain("alert(1)");
    expect(screen.getByText("Mes compétences")).toBeDefined();
  });

  test("états vide et erreur : jamais une page blanche", async () => {
    session = { id: "u1", prenom: "Sam" };
    await afficher();
    expect(screen.getByText(/Aucune annonce sur ton campus pour l’instant/)).toBeDefined();
    cleanup();
    lecture = { statut: "erreur" };
    await afficher();
    expect(screen.getByRole("alert").textContent).toMatch(/Impossible de charger les annonces/);
  });

  test("pied de page : annonces, publier, comment ça marche et pages légales ; jamais « ESD » hors de l'adresse", async () => {
    await afficher();
    const pied = within(screen.getByRole("navigation", { name: "Liens du pied de page" }));
    expect(pied.getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/annonces", "/annonces/publier", "/comment-ca-marche", "/mentions-legales", "/confidentialite"]);
    expect((document.body.textContent ?? "").replace(/@mail-esd\.com/g, "")).not.toMatch(/ESD/);
  });
});
