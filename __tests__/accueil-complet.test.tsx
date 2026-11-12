import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";

// Accueil complet (/accueil, refait le 12/11) : la page d'accueil du site, pour un visiteur et pour un compte.
// La session, le campus, les annonces et le profil sont simulés ; les règles d'accès sont prouvées par les tests
// de la base.
type Session = { id: string; prenom: string } | null;
let session: Session = null;
let competences: string[] = [];
let lecture: { statut: "ok"; annonces: unknown[] } | { statut: "erreur" } = { statut: "ok", annonces: [] };

vi.mock("../src/lib/session", () => ({ lireSession: async () => session }));
vi.mock("../src/lib/compte", () => ({ lireCompte: async () => (session ? { prenom: session.prenom } : null) }));
vi.mock("../src/components/BadgeNotifications", () => ({ default: () => null }));
vi.mock("../src/lib/mon-campus", () => ({ lireMonCampus: async () => ({ statut: "ok", campus: "paris" }) }));
vi.mock("../src/app/annonces/lire-liste", () => ({ lireAnnonces: async () => lecture }));
vi.mock("../src/lib/chiffres", async (original) => ({ ...(await original<typeof import("../src/lib/chiffres")>()), lireChiffres: async () => [{ valeur: 42, libelle: "annonces ouvertes sur ton campus" }, { valeur: 6, libelle: "campus ESP" }, { valeur: 7, libelle: "univers à troquer" }] }));
vi.mock("../src/app/accueil/photo-etudiants-esp-paris.webp", () => ({ default: { src: "/photo.webp", width: 1920, height: 1280, blurDataURL: "data:image/webp;base64,AAAA" } }));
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
  test("un grand bandeau photo : un seul titre de page, la photo décrite, son crédit, la promesse sur les coordonnées", async () => {
    await afficher();
    expect(metadata.title).toBe("Accueil");
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Troque tes talents avec ton campus."]);
    const bandeau = within(screen.getByRole("region", { name: "Troque tes talents avec ton campus." }));
    expect(bandeau.getByRole("img").getAttribute("alt")).toMatch(/étudiants de l’ESP .* canapé jaune/);
    expect(bandeau.getByText("Photo : e.linel · ESP Paris")).toBeDefined();
    expect(bandeau.getByText(/Tes coordonnées restent cachées jusqu’à ton accord/)).toBeDefined();
  });

  test("toutes les sections, chacune avec son titre", async () => {
    await afficher();
    const titres = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    for (const attendu of ["Comment ça marche", "Sept univers", "Tes protections", "Questions fréquentes", "Ton campus t’attend."]) expect(titres).toContain(attendu);
    expect(titres.some((t) => t?.startsWith("L’IA t’aide, tu décides"))).toBe(true);
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(expect.arrayContaining(["Publie", "Demande", "Échange"]));
  });

  test("visiteur : créer un compte, voir les annonces ou se connecter, puis choisir un campus", async () => {
    await afficher();
    const bandeau = within(screen.getByRole("region", { name: "Troque tes talents avec ton campus." }));
    expect(bandeau.getByText("L’entraide des étudiants de l’ESP")).toBeDefined();
    expect(bandeau.getByRole("link", { name: /Créer mon compte/ }).getAttribute("href")).toBe("/inscription");
    expect(bandeau.getByRole("link", { name: "Voir les annonces" }).getAttribute("href")).toBe("/annonces");
    expect(bandeau.getByRole("link", { name: "Se connecter" }).getAttribute("href")).toBe("/connexion?suite=%2Faccueil");
    const campus = within(screen.getByRole("list", { name: "Choisir un campus" })).getAllByRole("link");
    expect(campus.map((l) => l.getAttribute("href"))).toEqual(["paris", "lyon", "bordeaux", "toulouse", "nantes", "lille"].map((c) => `/annonces?campus=${c}`));
  });

  test("compte connecté : bonjour avec le prénom et le campus, publier en premier, raccourcis", async () => {
    session = { id: "u1", prenom: "Sam" };
    await afficher();
    const bandeau = within(screen.getByRole("region", { name: "Troque tes talents avec ton campus." }));
    expect(bandeau.getByText(/Salut Sam/).textContent).toMatch(/Campus de Paris/);
    expect(bandeau.getByRole("link", { name: /Publier une annonce/ }).getAttribute("href")).toBe("/annonces/publier");
    expect(bandeau.queryByRole("link", { name: "Se connecter" })).toBeNull();
    const raccourcis = within(screen.getByRole("list", { name: "Raccourcis" })).getAllByRole("link");
    expect(raccourcis.map((l) => l.getAttribute("href"))).toEqual(["/annonces/publier", "/demandes", "/profil/competences"]);
    expect(screen.getByText("Ajoute tes compétences")).toBeDefined();
  });

  test("de vraies annonces flottent sur la photo, et mènent à leur fiche", async () => {
    session = { id: "u1", prenom: "Sam" };
    lecture = { statut: "ok", annonces: [annonce(1, "Photos de soirée"), annonce(2, "Coloc près du campus")] };
    await afficher();
    const bandeau = within(screen.getByRole("region", { name: "Troque tes talents avec ton campus." }));
    expect(bandeau.getByRole("link", { name: /Photos de soirée/ }).getAttribute("href")).toBe("/annonces/00000000-0000-4000-8000-000000000001");
    expect(bandeau.getByRole("link", { name: /Coloc près du campus/ })).toBeDefined();
  });

  test("les 6 dernières annonces du campus au plus ; un titre « <script> » s'affiche comme du texte", async () => {
    session = { id: "u1", prenom: "Sam" };
    competences = ["Photo"];
    lecture = { statut: "ok", annonces: [annonce(1, "<script>alert(1)</script>"), ...[2, 3, 4, 5, 6, 7, 8].map((n) => annonce(n))] };
    await afficher();
    const liste = screen.getByRole("list", { name: "Dernières annonces" });
    expect(within(liste).getAllByRole("listitem")).toHaveLength(6);
    expect(within(liste).getByText("<script>alert(1)</script>")).toBeDefined();
    expect(document.querySelector("script:not([src])")?.textContent ?? "").not.toContain("alert(1)");
    expect(screen.getByText("Mes compétences")).toBeDefined();
  });

  test("les chiffres sont annoncés en entier aux lecteurs d'écran", async () => {
    await afficher();
    const chiffres = within(screen.getByRole("region", { name: "Trokéo en chiffres" }));
    expect(chiffres.getByText("42", { selector: ".sr-only" })).toBeDefined();
    expect(chiffres.getByText("annonces ouvertes sur ton campus")).toBeDefined();
  });

  test("les 7 univers mènent à la liste filtrée ; le bandeau qui défile est décoratif ; les questions sont des details natifs", async () => {
    await afficher();
    const univers = screen.getAllByRole("link").filter((l) => l.getAttribute("href")?.startsWith("/annonces?categorie="));
    expect(univers).toHaveLength(7);
    expect(document.querySelector(".defile")?.getAttribute("aria-hidden")).toBe("true");
    expect(document.querySelectorAll("details.faq-item")).toHaveLength(6);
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

  test("pied de page : les mêmes liens que la landing (survol jaune ou rouge foncé) ; jamais « ESD » hors de l'adresse", async () => {
    await afficher();
    const pied = within(screen.getByRole("navigation", { name: "Liens du pied de page" }));
    const liens = pied.getAllByRole("link");
    expect(liens.map((l) => l.getAttribute("href"))).toEqual(["/annonces", "/annonces/publier", "/comment-ca-marche", "/mentions-legales", "/confidentialite"]);
    for (const l of liens) expect(l.className).toContain("lien-jaune");
    expect((document.body.textContent ?? "").replace(/@mail-esd\.com/g, "")).not.toMatch(/ESD/);
  });
});
