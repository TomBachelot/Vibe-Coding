import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";

// Accueil complet (/accueil, en plein écran depuis le 26/11) : la page d'accueil du site, pour un visiteur et pour
// un compte.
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
vi.mock("../src/app/annonces/lire-liste", () => ({ lireAnnonces: async () => lecture, lireUniversLibres: async () => [] }));
vi.mock("../src/lib/chiffres", async (original) => ({ ...(await original<typeof import("../src/lib/chiffres")>()), lireChiffres: async () => [{ valeur: 42, libelle: "annonces ouvertes sur ton campus" }, { valeur: 6, libelle: "campus ESP" }, { valeur: 7, libelle: "univers de base, et sans limite" }] }));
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
  test("le haut : un seul titre de page, la démo de Trokéo dans son écran avec son bouton pause, la promesse", async () => {
    await afficher();
    expect(metadata.title).toBe("Accueil");
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Troque tes talents avec ton campus."]);
    const region = screen.getByRole("region", { name: "Troque tes talents avec ton campus." });
    const videos = document.querySelectorAll("video");
    expect(videos).toHaveLength(1);
    const video = region.querySelector("video");
    expect(video?.getAttribute("aria-hidden")).toBe("true");
    expect(video?.getAttribute("poster")).toBe("/videos/demo-trokeo.webp");
    expect(video?.querySelector("source")?.getAttribute("src")).toBe("/videos/demo-trokeo.mp4");
    // Plus de légende sous l’écran (26/11, à ta demande)
    expect(within(region).queryByText(/^Démo :/)).toBeNull();
    expect(video?.muted).toBe(true);
    expect(video?.hasAttribute("autoplay")).toBe(false);
    expect(within(region).getByRole("button", { name: /^Mettre en pause la vidéo/ }).getAttribute("aria-pressed")).toBe("false");
    expect(within(region).getByText(/Tes coordonnées restent cachées jusqu’à ton accord/)).toBeDefined();
  });

  test("plein écran : chaque partie est une diapo nommée, avec ses étiquettes ; la phrase et la photo de l'ESP sont retirées (26/11)", async () => {
    session = { id: "u1", prenom: "Sam" };
    await afficher();
    const parties = Array.from(document.querySelectorAll<HTMLElement>(".accueil-plein > .dia"));
    expect(parties.map((p) => p.dataset.dia)).toEqual(["Trokéo", "Annonces", "Chiffres", "Comment ça marche", "Univers", "IA", "Protections", "Campus", "Questions", "À toi"]);
    for (const p of parties) expect(p.querySelector(".dia-etiquettes")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByText(/Ici, ton talent vaut de l’or/)).toBeNull();
    expect(screen.queryByText(/e\.linel/)).toBeNull();
    expect(document.querySelector(".cadre-appli")?.className).toContain("cadre-plein");
  });

  test("les titres montent mot par mot sans changer leur texte pour les lecteurs d'écran", async () => {
    await afficher();
    const titre = screen.getByRole("heading", { level: 1 });
    expect(titre.querySelectorAll(".mot").length).toBeGreaterThan(4);
    // Le nom lu par un lecteur d'écran garde ses espaces
    expect(screen.getByRole("heading", { level: 1, name: "Troque tes talents avec ton campus." })).toBe(titre);
    expect(screen.getByRole("heading", { level: 2, name: "Comment ça marche" })).toBeDefined();
  });

  test("le dernier appel, centré : rejoindre (visiteur) ou publier (compte)", async () => {
    await afficher();
    let appel = within(screen.getByRole("region", { name: "Ton campus t’attend." }));
    expect(appel.getByRole("link", { name: /Créer mon compte/ }).getAttribute("href")).toBe("/inscription");
    cleanup();
    session = { id: "u1", prenom: "Sam" };
    await afficher();
    appel = within(screen.getByRole("region", { name: /Ton talent manque au campus/ }));
    expect(appel.getByRole("link", { name: /Publier une annonce/ }).getAttribute("href")).toBe("/annonces/publier");
  });

  test("épuré : ni bandeau qui défile, ni cartes qui flottent sur la vidéo, ni inclinaison à la souris", async () => {
    session = { id: "u1", prenom: "Sam" };
    lecture = { statut: "ok", annonces: [annonce(1, "Photos de soirée")] };
    await afficher();
    expect(document.querySelector(".defile")).toBeNull();
    expect(document.querySelector("[data-incline]")).toBeNull();
    const region = screen.getByRole("region", { name: "Troque tes talents avec ton campus." });
    expect(within(region).queryByRole("link", { name: /Photos de soirée/ })).toBeNull();
  });

  test("toutes les sections, chacune avec son titre", async () => {
    await afficher();
    const titres = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    for (const attendu of ["Comment ça marche", "Des univers sans limite", "Tes protections", "Questions fréquentes", "Ton campus t’attend."]) expect(titres).toContain(attendu);
    expect(titres.some((t) => t?.startsWith("L’IA t’aide, tu décides"))).toBe(true);
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(expect.arrayContaining(["Publie", "Demande", "Échange"]));
  });

  test("visiteur : créer un compte, voir les annonces ou se connecter, puis choisir un campus", async () => {
    await afficher();
    const bandeau = within(screen.getByRole("region", { name: "Troque tes talents avec ton campus." }));
    expect(bandeau.getByText("L’entraide des étudiants de l’ESP", { selector: ".ep-surtitre" })).toBeDefined();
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
    const actions = within(document.querySelector(".ep-actions") as HTMLElement);
    expect(actions.getAllByRole("link")[0].textContent).toMatch(/Publier une annonce/);
    expect(actions.getAllByRole("link")[0].getAttribute("href")).toBe("/annonces/publier");
    expect(bandeau.queryByRole("link", { name: "Se connecter" })).toBeNull();
    const raccourcis = within(screen.getByRole("list", { name: "Raccourcis" })).getAllByRole("link");
    expect(raccourcis.map((l) => l.getAttribute("href"))).toEqual(["/annonces/publier", "/demandes", "/profil/competences"]);
    expect(screen.getByText("Ajoute tes compétences")).toBeDefined();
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

  test("les chiffres sont posés simplement, en entier", async () => {
    await afficher();
    const chiffres = within(screen.getByRole("region", { name: "Trokéo en chiffres" }));
    expect(chiffres.getByText("42")).toBeDefined();
    expect(chiffres.getByText("annonces ouvertes sur ton campus")).toBeDefined();
  });

  test("univers sans limite : les 6 univers de base mènent à la liste filtrée, « + Ton univers » à la publication ; les questions sont des details natifs", async () => {
    await afficher();
    const univers = screen.getAllByRole("link").filter((l) => l.getAttribute("href")?.startsWith("/annonces?categorie="));
    expect(univers).toHaveLength(6);
    expect(screen.getByRole("link", { name: /\+ Ton univers/ }).getAttribute("href")).toBe("/annonces/publier");
    // IA et protections : chaque mini-interface a son titre et sa phrase, la scène est décorative
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(expect.arrayContaining(["Ton profil depuis ton CV", "Tes coordonnées après ton accord"]));
    for (const scene of document.querySelectorAll(".scene-ecran")) expect(scene.getAttribute("aria-hidden")).toBe("true");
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
    expect(liens.map((l) => l.getAttribute("href"))).toEqual(["/annonces", "/annonces/publier", "/accueil#comment-ca-marche", "/mentions-legales", "/confidentialite"]);
    for (const l of liens) expect(l.className).toContain("lien-jaune");
    expect((document.body.textContent ?? "").replace(/@mail-esd\.com/g, "")).not.toMatch(/ESD/);
  });
});
