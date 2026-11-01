import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";

// L'action serveur (Supabase) n'est pas lancée ici : on teste l'écran et l'accès réservé aux comptes
vi.mock("../src/app/annonces/publier/actions", () => ({ publierAnnonce: vi.fn() }));
const lireCompte = vi.fn();
vi.mock("../src/lib/compte", () => ({ lireCompte: () => lireCompte() }));
const redirect = vi.fn((chemin: string) => {
  throw Object.assign(new Error("NEXT_REDIRECT"), { chemin });
});
vi.mock("next/navigation", () => ({ redirect: (chemin: string) => redirect(chemin) }));

import * as page from "../src/app/annonces/publier/page";
import AccesPublier from "../src/app/annonces/publier/AccesPublier";
import FormulairePublier from "../src/app/annonces/publier/FormulairePublier";
import type { EtatPublication } from "../src/lib/publier";

type Action = (etat: EtatPublication, donnees: FormData) => Promise<EtatPublication>;

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(cleanup);

const afficher = (action: Action = vi.fn()) => render(<FormulairePublier action={action} />);
const titre = () => screen.getByLabelText("Titre") as HTMLInputElement;
const description = () => screen.getByLabelText("Description") as HTMLTextAreaElement;
const publier = async () => {
  await act(async () => {
    fireEvent.submit(screen.getByRole("button", { name: /Publier/ }).closest("form")!);
  });
};

describe("accès à la page « Publier une annonce »", () => {
  test("titre d'onglet, cadre de l'appli (pleine largeur, titre dans le bandeau), compte lu dans un Suspense", () => {
    expect(page.metadata.title).toBe("Publier une annonce");
    const code = readFileSync(join(__dirname, "../src/app/annonces/publier/page.tsx"), "utf8");
    expect(code).toMatch(/<CadreAppli\s+titre="Publier une annonce"/);
    expect(code).toMatch(/actif="publier"/);
    expect(code).toMatch(/<Suspense/);
    expect(code).toMatch(/<AccesPublier/);
  });

  test("sans compte : envoi vers la connexion, qui ramène ici ensuite", async () => {
    lireCompte.mockResolvedValue(null);
    await expect(AccesPublier()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/connexion?suite=%2Fannonces%2Fpublier");
  });

  test("avec un compte : le formulaire s'affiche", async () => {
    lireCompte.mockResolvedValue({ prenom: "Léa" });
    render(await AccesPublier());
    // Le titre de la page est dans le bandeau du cadre ; l'aperçu porte le prénom du compte
    expect(screen.getByRole("button", { name: "Publier" })).toBeDefined();
    expect(document.querySelector(".auteur-carte")?.textContent).toBe("LLéa");
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe("formulaire « Publier une annonce »", () => {
  test("chaque champ a un libellé visible ; type et catégorie sont des choix, aucun coché d'avance", () => {
    afficher();
    const type = screen.getByRole("group", { name: "Type d’annonce" });
    expect(within(type).getAllByRole("radio").map((r) => (r as HTMLInputElement).labels?.[0]?.textContent?.trim())).toEqual(["Je propose", "Je cherche"]);
    const categorie = screen.getByRole("group", { name: "Catégorie" });
    expect(within(categorie).getAllByRole("radio").map((r) => (r as HTMLInputElement).labels?.[0]?.textContent?.trim())).toEqual([
      "Photo",
      "Vidéo",
      "Dev",
      "Community management",
      "Logement/coloc",
      "Covoiturage",
      "Autre",
    ]);
    for (const r of screen.getAllByRole("radio")) expect((r as HTMLInputElement).checked).toBe(false);
    expect(titre().tagName).toBe("INPUT");
    expect(description().tagName).toBe("TEXTAREA");
  });

  test("le formulaire envoie les identifiants des listes (pas les libellés)", () => {
    afficher();
    const radios = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(radios.map((r) => `${r.name}=${r.value}`)).toEqual([
      "type=propose",
      "type=cherche",
      "categorie=photo",
      "categorie=video",
      "categorie=dev",
      "categorie=community-management",
      "categorie=logement-coloc",
      "categorie=covoiturage",
      "categorie=autre",
    ]);
    expect(titre().name).toBe("titre");
    expect(description().name).toBe("description");
  });

  test("rappel : aucune coordonnée dans l'annonce, elles ne sont partagées qu'après accord", () => {
    afficher();
    expect(screen.getByText(/Pas de coordonnées dans l’annonce/)).toBeDefined();
  });

  test("compteurs de caractères : « n / 80 » et « n / 1 000 », en erreur au-delà", () => {
    afficher();
    fireEvent.change(titre(), { target: { value: "📸 Shooting" } });
    expect(screen.getByText("10 / 80")).toBeDefined();
    fireEvent.change(titre(), { target: { value: "A".repeat(81) } });
    expect(screen.getByText("81 / 80").getAttribute("data-depasse")).toBe("true");
    fireEvent.change(description(), { target: { value: "Bonjour" } });
    expect(screen.getByText("7 / 1 000")).toBeDefined();
  });

  test("près de la limite, le lecteur d'écran l'annonce (sans interrompre)", () => {
    afficher();
    fireEvent.change(titre(), { target: { value: "A".repeat(77) } });
    expect(screen.getByText("Titre : plus que 3 caractères.").getAttribute("aria-live") ?? screen.getByText("Titre : plus que 3 caractères.").closest("[aria-live]")?.getAttribute("aria-live")).toBe("polite");
    fireEvent.change(titre(), { target: { value: "A".repeat(82) } });
    expect(screen.getByText("Titre : 2 caractères de trop.")).toBeDefined();
  });

  test("une erreur ne s'affiche pas pendant la frappe, mais en quittant le champ", () => {
    afficher();
    fireEvent.change(titre(), { target: { value: "Abc" } });
    expect(screen.queryByText(/5 caractères au moins/)).toBeNull();
    fireEvent.blur(titre());
    expect(screen.getByText("Ton titre doit faire 5 caractères au moins (3 pour l’instant).")).toBeDefined();
    expect(titre().getAttribute("aria-invalid")).toBe("true");
    // Le message est relié au champ pour les lecteurs d'écran
    const erreur = screen.getByText("Ton titre doit faire 5 caractères au moins (3 pour l’instant).");
    expect(titre().getAttribute("aria-describedby")).toContain(erreur.id);
  });

  test("une coordonnée tapée dans la description est signalée en quittant le champ", () => {
    afficher();
    fireEvent.change(description(), { target: { value: "Appelle-moi au 06 12 34 56 78 pour le gala." } });
    fireEvent.blur(description());
    expect(screen.getByText(/Pas de coordonnées dans l’annonce \(email/)).toBeDefined();
  });

  test("à l'envoi, les erreurs du serveur s'affichent sous chaque champ et le curseur va sur la première", async () => {
    const action = vi.fn<Action>(async () => ({
      statut: "saisie",
      valeurs: { type: "", categorie: "", titre: "Abc", description: "" },
      erreurs: { type: "Choisis « Je propose » ou « Je cherche ».", categorie: "Choisis une catégorie.", titre: "Ton titre doit faire 5 caractères au moins (3 pour l’instant).", description: "Décris ton annonce." },
    }));
    afficher(action);
    await publier();
    expect(action).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Choisis « Je propose » ou « Je cherche ».")).toBeDefined();
    expect(screen.getByText("Choisis une catégorie.")).toBeDefined();
    expect(screen.getByText("Décris ton annonce.")).toBeDefined();
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Je propose" }));
    expect(screen.getByRole("group", { name: "Type d’annonce" }).getAttribute("data-erreur")).toBe("true");
  });

  test("le choix d'un type ou d'une catégorie efface son erreur", async () => {
    const action = vi.fn<Action>(async () => ({ statut: "saisie", valeurs: { type: "", categorie: "", titre: "", description: "" }, erreurs: { type: "Choisis « Je propose » ou « Je cherche »." } }));
    afficher(action);
    await publier();
    fireEvent.click(screen.getByRole("radio", { name: "Je cherche" }));
    expect((screen.getByRole("radio", { name: "Je cherche" }) as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByText("Choisis « Je propose » ou « Je cherche ».")).toBeNull();
  });

  test("la saisie nettoyée par le serveur revient dans les champs, avec le message général", async () => {
    const action = vi.fn<Action>(async () => ({
      statut: "saisie",
      valeurs: { type: "cherche", categorie: "photo", titre: "Photographe pour le gala", description: "Je cherche un photographe pour le gala." },
      message: "Tu as déjà 10 annonces ouvertes : clos-en une avant d’en publier une autre.",
    }));
    afficher(action);
    fireEvent.change(titre(), { target: { value: "  Photographe pour le gala  " } });
    await publier();
    expect(screen.getByRole("alert").textContent).toContain("Tu as déjà 10 annonces ouvertes");
    expect(titre().value).toBe("Photographe pour le gala");
    expect((screen.getByRole("radio", { name: "Je cherche" }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("radio", { name: "Photo" }) as HTMLInputElement).checked).toBe(true);
  });

  test("serveur injoignable (réseau coupé) : message clair, la saisie est gardée, jamais de page blanche", async () => {
    const action = vi.fn<Action>(async () => {
      throw new TypeError("Failed to fetch");
    });
    afficher(action);
    fireEvent.click(screen.getByRole("radio", { name: "Je propose" }));
    fireEvent.change(titre(), { target: { value: "Photos de soirées" } });
    await publier();
    expect(screen.getByRole("alert").textContent).toContain("Connexion impossible pour le moment");
    expect(titre().value).toBe("Photos de soirées");
    expect((screen.getByRole("radio", { name: "Je propose" }) as HTMLInputElement).checked).toBe(true);
  });

  test("pendant l'envoi, le bouton est désactivé (pas de double publication) et l'attente est annoncée", async () => {
    let finir: (e: EtatPublication) => void = () => {};
    const action = vi.fn<Action>(() => new Promise((r) => (finir = r)));
    afficher(action);
    await publier();
    const bouton = screen.getByRole("button", { name: /Publication/ }) as HTMLButtonElement;
    expect(bouton.disabled).toBe(true);
    expect(screen.getByText("Publication de ton annonce en cours…")).toBeDefined();
    await act(async () => finir({ statut: "saisie" }));
  });

  test("chaque consigne n'est dite qu'une fois (les compteurs donnent les limites)", () => {
    afficher();
    expect(screen.getAllByText(/Pas de coordonnées/)).toHaveLength(1);
    expect(screen.queryByText(/De 5 à 80 caractères|De 20 à 1 000 caractères/)).toBeNull();
    expect(screen.getByText("0 / 80")).toBeDefined();
    expect(screen.getByText("0 / 1 000")).toBeDefined();
  });

  test("aperçu en direct : la carte de l'annonce suit la saisie (masquée aux lecteurs d'écran, qui lisent les champs)", () => {
    afficher();
    const apercu = document.querySelector(".apercu") as HTMLElement;
    expect(apercu.getAttribute("aria-hidden")).toBe("true");
    expect(apercu.textContent).toContain("Ton titre apparaîtra ici");
    fireEvent.click(screen.getByRole("radio", { name: "Je cherche" }));
    fireEvent.click(screen.getByRole("radio", { name: "Covoiturage" }));
    fireEvent.change(titre(), { target: { value: "<script>alert(1)</script> Lyon 🚗" } });
    fireEvent.change(description(), { target: { value: "Je cherche un covoit' pour Lyon vendredi soir." } });
    expect(apercu.querySelector(".titre-carte")?.textContent).toBe("<script>alert(1)</script> Lyon 🚗");
    expect(apercu.querySelector("script")).toBeNull();
    expect(apercu.querySelector(".description-carte")?.textContent).toBe("Je cherche un covoit' pour Lyon vendredi soir.");
    expect(apercu.querySelector(".pastille-type")?.textContent).toBe("Je cherche");
    expect(apercu.querySelector(".pastille-categorie")?.textContent).toBe("Covoiturage");
    expect(apercu.querySelector(".carte-annonce")?.getAttribute("data-type")).toBe("cherche");
    // L'objet de la catégorie (ici la voiture), en icône à plat tant que la 3D n'est pas prête
    expect(apercu.querySelector("svg[data-categorie='covoiturage']")).not.toBeNull();
  });

  test("progression : les 4 étapes se cochent, puis « Tout est bon »", () => {
    afficher();
    expect(screen.getByText("Encore 4 étapes avant de publier")).toBeDefined();
    fireEvent.click(screen.getByRole("radio", { name: "Je propose" }));
    fireEvent.click(screen.getByRole("radio", { name: "Dev" }));
    expect(screen.getByText("Encore 2 étapes avant de publier")).toBeDefined();
    fireEvent.change(titre(), { target: { value: "Je code ton site vitrine" } });
    fireEvent.change(description(), { target: { value: "Next.js et React, pour le site de ton asso." } });
    expect(screen.getByText("Tout est bon : à toi de jouer !")).toBeDefined();
    const etapes = screen.getByRole("list", { name: "Étapes de l’annonce" });
    expect([...etapes.querySelectorAll("li")].map((li) => li.getAttribute("data-ok"))).toEqual(["true", "true", "true", "true"]);
    expect(screen.getByRole("button", { name: "Publier" }).getAttribute("data-pret")).toBe("true");
  });

  test("un lien permet de renoncer et de revenir à l'accueil", () => {
    afficher();
    expect(screen.getByRole("link", { name: "Annuler" }).getAttribute("href")).toBe("/");
  });
});
