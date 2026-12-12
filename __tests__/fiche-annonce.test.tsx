import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

// Supabase simulé : on vérifie ce que la fiche demande à la base et ce qu'elle affiche. Qui peut lire quoi est
// décidé par la RLS (B1, migration-annonces.test.ts) : ici, « rien de lisible » doit afficher « introuvable ».
const maybeSingle = vi.fn();
const eq = vi.fn<(colonne: string, valeur: string) => { maybeSingle: typeof maybeSingle }>(() => ({ maybeSingle }));
const select = vi.fn<(colonnes: string) => { eq: typeof eq }>(() => ({ eq }));
const from = vi.fn<(table: string) => { select: typeof select }>(() => ({ select }));
const creerClientServeur = vi.fn(async () => ({ from }));
vi.mock("../src/lib/supabase/serveur", () => ({ creerClientServeur: () => creerClientServeur() }));

import * as page from "../src/app/annonces/[id]/page";
import FicheAnnonce from "../src/app/annonces/[id]/FicheAnnonce";
import { lireAnnonce } from "../src/app/annonces/[id]/lire";

const ID = "8f6c2a3e-1b4d-4c5e-9f00-112233445566";
const ANNONCE = {
  id: ID,
  type: "cherche",
  categorie: "photo",
  titre: "<script>alert(1)</script> 📸 Gala d'été",
  description: "Je cherche un photographe pour le gala de mon asso.\nSoirée à l'École, « déjà » prévue !",
  statut: "ouverte",
  cree_le: "2026-11-01T18:30:00+00:00",
  auteur: "11111111-1111-4111-8111-111111111111",
  profils: { prenom: "Léa" },
};

beforeEach(() => {
  vi.clearAllMocks();
  maybeSingle.mockResolvedValue({ data: ANNONCE, error: null });
});
afterEach(cleanup);

async function afficher(id = ID, recherche: Record<string, string> = {}) {
  render(await FicheAnnonce({ params: Promise.resolve({ id }), searchParams: Promise.resolve(recherche) }));
}

describe("lire une annonce dans la base", () => {
  test("demande les seules colonnes affichées, et le prénom de l'auteur (profil public), jamais une coordonnée", async () => {
    expect(await lireAnnonce(ID)).toEqual({ statut: "ok", annonce: ANNONCE });
    expect(from).toHaveBeenCalledWith("annonces");
    const colonnes = select.mock.calls[0][0];
    // L'identifiant de l'auteur sert à lui montrer ses actions (B5, B6) ; ce n'est pas une coordonnée
    // campus (05/11) : celui de l'auteur, affiché sur la fiche ; ce n'est pas une coordonnée
    // exemple (19/11) : annonce de la simulation, signalée par une pastille ; ce n'est pas une coordonnée
    // univers (26/11) : univers libre d'une annonce « Autre », sans coordonnées (vérifié par la base)
    expect(colonnes).toBe("id, type, categorie, univers, titre, description, statut, cree_le, auteur, campus, exemple, profils(prenom)");
    expect(colonnes).not.toMatch(/email|telephone|coordonnees/);
    expect(eq).toHaveBeenCalledWith("id", ID);
  });

  test.each(["123", "pas-un-uuid", `${ID}x`, "' or 1=1 --", ""])("un identifiant qui n'est pas un UUID (« %s ») : introuvable, sans appeler la base", async (id) => {
    expect(await lireAnnonce(id)).toEqual({ statut: "introuvable" });
    expect(creerClientServeur).not.toHaveBeenCalled();
  });

  test("rien de lisible (absente, supprimée, pourvue ou masquée pour un autre que l'auteur) : introuvable", async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await lireAnnonce(ID)).toEqual({ statut: "introuvable" });
  });

  test("réseau coupé ou base injoignable : erreur de chargement (pas « introuvable »)", async () => {
    maybeSingle.mockResolvedValue({ data: null, error: { code: "", message: "TypeError: fetch failed" } });
    expect(await lireAnnonce(ID)).toEqual({ statut: "erreur" });
    maybeSingle.mockRejectedValue(new TypeError("fetch failed"));
    expect(await lireAnnonce(ID)).toEqual({ statut: "erreur" });
  });
});

describe("fiche d'une annonce", () => {
  test("titre d'onglet, cadre de l'appli (pleine largeur), annonce lue dans un Suspense", () => {
    expect(page.metadata.title).toBe("Annonce");
    const code = readFileSync(join(__dirname, "../src/app/annonces/[id]/page.tsx"), "utf8");
    expect(code).toMatch(/<CadreAppli>/);
    expect(code).toMatch(/<Suspense/);
  });

  test("affiche type, catégorie, titre, description, auteur et date", async () => {
    await afficher();
    // Fiche éditoriale (12/12) : au-dessus du titre, l'univers avec son objet 3D, puis le type et la catégorie
    const surtitre = document.querySelector(".fiche-surtitre")!;
    expect(surtitre.getAttribute("data-univers")).toBe("photo");
    expect(surtitre.textContent).toBe("Besoin · Photo");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(ANNONCE.titre);
    expect(screen.getByText(/Je cherche un photographe pour le gala/).textContent).toBe(ANNONCE.description);
    expect(screen.getByText("Publiée par Léa le 1 novembre 2026")).toBeDefined();
  });

  test("annonce d'exemple (simulation) : la pastille « Exemple » et une phrase qui dit que personne n'y répondra", async () => {
    maybeSingle.mockResolvedValue({ data: { ...ANNONCE, exemple: true }, error: null });
    await afficher();
    expect(document.querySelector(".fiche-surtitre")?.textContent).toBe("Besoin · Photo · Exemple");
    expect(screen.getByText(/Annonce d’exemple/).textContent).toMatch(/personne n’y répondra/);
  });

  test("une vraie annonce : ni pastille ni phrase d'exemple", async () => {
    await afficher();
    expect(screen.queryByText("Exemple")).toBeNull();
    expect(screen.queryByText(/Annonce d’exemple/)).toBeNull();
  });

  test("le code s'affiche comme du texte, jamais exécuté ; emojis et accents intacts", async () => {
    const { container } = render(await FicheAnnonce({ params: Promise.resolve({ id: ID }), searchParams: Promise.resolve({}) }));
    expect(container.querySelector("script")).toBeNull();
    expect(container.textContent).toContain("<script>alert(1)</script> 📸 Gala d'été");
    expect(container.textContent).toContain("Soirée à l'École, « déjà » prévue !");
  });

  test("juste après la publication : « Annonce publiée », en premier, avec une pluie de confettis décorative", async () => {
    const { container } = render(await FicheAnnonce({ params: Promise.resolve({ id: ID }), searchParams: Promise.resolve({ publiee: "1" }) }));
    expect(screen.getByRole("status").textContent).toContain("Annonce publiée");
    expect(container.querySelector("article")?.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelectorAll(".confettis span").length).toBeGreaterThan(10);
  });

  test("l'objet 3D de la catégorie accompagne l'univers (image décorative, nacrée la nuit, rouge le jour)", async () => {
    const { container } = render(await FicheAnnonce({ params: Promise.resolve({ id: ID }), searchParams: Promise.resolve({}) }));
    expect(container.querySelector("article")?.getAttribute("data-type")).toBe("cherche");
    const objets = [...container.querySelectorAll(".fiche-surtitre img")];
    expect(objets.map((i) => decodeURIComponent(i.getAttribute("src") ?? ""))).toEqual([expect.stringContaining("/univers/photo.webp"), expect.stringContaining("/univers/jour/photo.webp")]);
    for (const i of objets) expect(i.getAttribute("aria-hidden")).toBe("true");
  });

  test("sans ce retour, pas de message de publication", async () => {
    await afficher();
    expect(screen.queryByText(/Annonce publiée/)).toBeNull();
  });

  test.each([
    ["pourvue", "Annonce pourvue : elle n’apparaît plus dans la liste."],
    ["masquee", "Annonce masquée en attente de modération : elle n’apparaît plus dans la liste."],
  ])("son auteur voit son annonce %s, avec son état", async (statut, message) => {
    maybeSingle.mockResolvedValue({ data: { ...ANNONCE, statut }, error: null });
    await afficher();
    expect(screen.getByText(message)).toBeDefined();
  });

  test("introuvable : un message clair et un lien de retour (identifiant d'un autre, ou adresse bricolée)", async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });
    await afficher();
    expect(screen.getByRole("heading", { level: 1, name: "Annonce introuvable" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Retour à l’accueil" }).getAttribute("href")).toBe("/");
    await afficher("pas-un-uuid");
    expect(screen.getAllByRole("heading", { level: 1, name: "Annonce introuvable" })).toHaveLength(2);
  });

  test("réseau coupé : un message, jamais une page blanche", async () => {
    maybeSingle.mockRejectedValue(new TypeError("fetch failed"));
    await afficher();
    expect(screen.getByRole("alert").textContent).toContain("Impossible de charger l’annonce");
  });
});

describe("retour à la liste (12/12)", () => {
  test("un visiteur revient aux annonces du campus de l'annonce, pas au choix des campus", async () => {
    maybeSingle.mockResolvedValue({ data: { ...ANNONCE, campus: "bordeaux" }, error: null });
    await afficher();
    expect(screen.getByRole("link", { name: /Annonces de Bordeaux/ }).getAttribute("href")).toBe("/annonces?campus=bordeaux");
  });
});
