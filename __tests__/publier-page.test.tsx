import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";

// L'action serveur (Supabase) n'est pas lancée ici : on teste l'écran et l'accès réservé aux comptes
vi.mock("../src/app/annonces/publier/actions", () => ({ publierAnnonce: vi.fn(), redigerAvecIA: vi.fn() }));
const lireCompte = vi.fn();
vi.mock("../src/lib/compte", () => ({ lireCompte: () => lireCompte() }));
// Campus du compte (05/11)
const lireMonCampus = vi.fn();
vi.mock("../src/lib/mon-campus", () => ({ lireMonCampus: () => lireMonCampus() }));
const redirect = vi.fn((chemin: string) => {
  throw Object.assign(new Error("NEXT_REDIRECT"), { chemin });
});
vi.mock("next/navigation", () => ({ redirect: (chemin: string) => redirect(chemin) }));

import * as page from "../src/app/annonces/publier/page";
import AccesPublier from "../src/app/annonces/publier/AccesPublier";
import FormulairePublier from "../src/app/annonces/publier/FormulairePublier";
import ParcoursPublier from "../src/app/annonces/publier/ParcoursPublier";
import type { EtatPublication } from "../src/lib/publier";

type Action = (etat: EtatPublication, donnees: FormData) => Promise<EtatPublication>;

beforeEach(() => {
  vi.clearAllMocks();
  lireMonCampus.mockResolvedValue({ statut: "ok", campus: "paris" });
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
  test("titre d'onglet, cadre de l'appli (sans bandeau de titre : chaque étape a le sien), compte lu dans un Suspense", () => {
    expect(page.metadata.title).toBe("Publier une annonce");
    const code = readFileSync(join(__dirname, "../src/app/annonces/publier/page.tsx"), "utf8");
    expect(code).toMatch(/<CadreAppli\s+actif="publier"/);
    expect(code).not.toMatch(/titre=/);
    expect(code).toMatch(/<Suspense/);
    expect(code).toMatch(/<AccesPublier/);
  });

  test("sans compte : envoi vers la connexion, qui ramène ici ensuite", async () => {
    lireCompte.mockResolvedValue(null);
    await expect(AccesPublier()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/connexion?suite=%2Fannonces%2Fpublier");
  });

  test("avec un compte : le parcours s'ouvre sur sa première étape", async () => {
    lireCompte.mockResolvedValue({ prenom: "Léa" });
    render(await AccesPublier());
    expect(screen.getByRole("heading", { level: 1, name: "Tu proposes ou tu cherches ?" })).toBeDefined();
    expect(redirect).not.toHaveBeenCalled();
  });

  test("compte sans campus (créé avant le 05/11) : il choisit son campus d'abord, puis revient publier", async () => {
    lireCompte.mockResolvedValue({ prenom: "Léa" });
    lireMonCampus.mockResolvedValue({ statut: "aucun" });
    await expect(AccesPublier()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/campus?suite=%2Fannonces%2Fpublier");
  });

  test("l'aperçu final dit sur quel campus l'annonce paraîtra", () => {
    render(<ParcoursPublier action={vi.fn()} prenom="Léa" campus="Nantes" />);
    fireEvent.click(screen.getByRole("button", { name: /Je propose/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Dev/ }));
    fireEvent.change(screen.getByLabelText("Titre"), { target: { value: "Je code ton site vitrine" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Next.js et React, pour le site de ton asso." } });
    fireEvent.click(screen.getByRole("button", { name: "Voir l’aperçu →" }));
    expect(screen.getByText(/étudiants de l’ESP, campus de Nantes/)).toBeDefined();
  });
});

describe("formulaire « Modifier mon annonce » (même règles, tout sur un écran)", () => {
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

  test("aperçu : la carte de couleur suit la saisie (masquée aux lecteurs d'écran, qui lisent les champs), sans pastille « Aperçu en direct »", () => {
    afficher();
    const apercu = document.querySelector(".apercu") as HTMLElement;
    expect(apercu.getAttribute("aria-hidden")).toBe("true");
    expect(apercu.textContent).not.toContain("Aperçu en direct");
    expect(apercu.textContent).toContain("Ton titre apparaîtra ici");
    fireEvent.click(screen.getByRole("radio", { name: "Je cherche" }));
    fireEvent.click(screen.getByRole("radio", { name: "Covoiturage" }));
    fireEvent.change(titre(), { target: { value: "<script>alert(1)</script> Lyon 🚗" } });
    fireEvent.change(description(), { target: { value: "Je cherche un covoit' pour Lyon vendredi soir." } });
    const carte = apercu.querySelector(".carte-univers") as HTMLElement;
    expect(carte.getAttribute("data-univers")).toBe("covoiturage");
    expect(carte.getAttribute("data-type")).toBe("cherche");
    expect(carte.querySelector(".carte-univers-titre")?.textContent).toBe("<script>alert(1)</script> Lyon 🚗");
    expect(carte.querySelector("script")).toBeNull();
    expect(carte.querySelector(".carte-univers-texte")?.textContent).toBe("Je cherche un covoit' pour Lyon vendredi soir.");
    expect([...carte.querySelectorAll(".pastille-univers")].map((p) => p.textContent)).toEqual(["Je cherche", "Covoiturage"]);
    // L'objet de la catégorie (ici la voiture), en icône à plat tant que la 3D n'est pas prête
    expect(carte.querySelector("svg[data-categorie='covoiturage']")).not.toBeNull();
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

// Le parcours en 4 étapes de la page « Publier une annonce »
describe("parcours « Publier une annonce » en 4 étapes", () => {
  const ouvrir = (action: Action = vi.fn()) => render(<ParcoursPublier action={action} prenom="Léa" />);
  const titreEtape = () => screen.getByRole("heading", { level: 1 }).textContent;
  const cache = (nom: string) => (document.querySelector(`input[type=hidden][name=${nom}]`) as HTMLInputElement).value;
  const jusquAuTexte = () => {
    fireEvent.click(screen.getByRole("button", { name: /Je cherche/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Photo/ }));
  };
  const remplir = (t = "Photographe pour le gala", d = "Je cherche un photographe pour le gala de mon asso, le 12 décembre.") => {
    fireEvent.change(screen.getByLabelText("Titre"), { target: { value: t } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: d } });
  };
  const versApercu = () => fireEvent.click(screen.getByRole("button", { name: "Voir l’aperçu →" }));
  const envoyer = async () => {
    await act(async () => {
      fireEvent.submit(document.querySelector("form.parcours")!);
    });
  };

  test("étape 1 : deux grandes cartes, aucune choisie d'avance, et un lien pour renoncer", () => {
    ouvrir();
    expect(titreEtape()).toBe("Tu proposes ou tu cherches ?");
    expect(screen.getByText("Étape 1 sur 4")).toBeDefined();
    const cartes = screen.getAllByRole("button").filter((b) => b.classList.contains("carte-type"));
    expect(cartes.map((c) => c.querySelector(".carte-type-titre")?.textContent)).toEqual(["Je propose", "Je cherche"]);
    for (const c of cartes) expect(c.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("link", { name: "Annuler" }).getAttribute("href")).toBe("/annonces");
  });

  test("un choix fait passer à l'étape suivante, le curseur va sur son titre (lu par les lecteurs d'écran)", () => {
    ouvrir();
    fireEvent.click(screen.getByRole("button", { name: /Je cherche/ }));
    expect(titreEtape()).toBe("Dans quel univers ?");
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));
    expect(screen.getByText("Étape 2 sur 4 : Dans quel univers ?")).toBeDefined();
    expect(cache("type")).toBe("cherche");
  });

  test("étape 2 : les 7 univers de la liste, chacun dans sa couleur", () => {
    ouvrir();
    fireEvent.click(screen.getByRole("button", { name: /Je propose/ }));
    const tuiles = [...document.querySelectorAll(".tuile-univers")];
    expect(tuiles.map((t) => t.querySelector(".tuile-nom")?.textContent?.replace("\u200B", ""))).toEqual(["Photo", "Vidéo", "Dev", "Community management", "Logement/coloc", "Covoiturage", "Autre"]);
    expect(tuiles.map((t) => t.getAttribute("data-univers"))).toEqual(["photo", "video", "dev", "community-management", "logement-coloc", "covoiturage", "autre"]);
    fireEvent.click(tuiles[2]);
    expect(cache("categorie")).toBe("dev");
    expect(document.querySelector("form.parcours")?.getAttribute("data-univers")).toBe("dev");
  });

  test("étape 3 : libellés visibles, compteurs, rappel des coordonnées dit une fois, carte qui se remplit (texte, jamais du code)", () => {
    ouvrir();
    jusquAuTexte();
    expect(titreEtape()).toBe("Raconte-nous tout");
    expect(screen.getByText("0 / 80")).toBeDefined();
    expect(screen.getByText("0 / 1 000")).toBeDefined();
    expect(screen.getAllByText(/Pas de coordonnées/)).toHaveLength(1);
    remplir("<script>alert(1)</script> Gala 📸", "Shooting du gala de l’asso, accents é è à et emojis 🎉.");
    const carte = document.querySelector(".parcours-carte .carte-univers") as HTMLElement;
    expect(carte.closest("[aria-hidden='true']")).not.toBeNull();
    expect(carte.getAttribute("data-univers")).toBe("photo");
    expect(carte.querySelector(".carte-univers-titre")?.textContent).toBe("<script>alert(1)</script> Gala 📸");
    expect(carte.querySelector("script")).toBeNull();
    expect(carte.textContent).toContain("Léa");
    expect(cache("titre")).toBe("<script>alert(1)</script> Gala 📸");
  });

  test("étape 3 : pas d'erreur pendant la frappe ; « Voir l'aperçu » montre les erreurs et reste sur l'étape", () => {
    ouvrir();
    jusquAuTexte();
    remplir("Abc", "Appelle-moi au 06 12 34 56 78 pour le gala.");
    expect(screen.queryByText(/5 caractères au moins/)).toBeNull();
    versApercu();
    expect(titreEtape()).toBe("Raconte-nous tout");
    expect(screen.getByText("Ton titre doit faire 5 caractères au moins (3 pour l’instant).")).toBeDefined();
    expect(screen.getByText(/Pas de coordonnées dans l’annonce \(email/)).toBeDefined();
    expect(screen.getByLabelText("Titre").getAttribute("aria-invalid")).toBe("true");
  });

  test("étape 4 : l'aperçu en grand, des raccourcis pour corriger, puis l'envoi des 4 réponses ensemble", async () => {
    const action = vi.fn<Action>(async () => ({ statut: "saisie" }));
    ouvrir(action);
    jusquAuTexte();
    remplir();
    versApercu();
    expect(titreEtape()).toBe("Prêt à publier ?");
    expect(document.querySelector(".parcours-carte-finale .carte-univers-titre")?.textContent).toBe("Photographe pour le gala");
    await envoyer();
    expect(action).toHaveBeenCalledTimes(1);
    const donnees = action.mock.calls[0][1];
    // univers (26/11) : vide hors « Autre »
    expect([...donnees.keys()].sort()).toEqual(["categorie", "description", "titre", "type", "univers"]);
    expect(donnees.get("type")).toBe("cherche");
    expect(donnees.get("categorie")).toBe("photo");
    expect(donnees.get("titre")).toBe("Photographe pour le gala");
  });

  test("retour en arrière : les choix sont gardés (coche visible sur le choix fait)", () => {
    ouvrir();
    jusquAuTexte();
    remplir();
    fireEvent.click(screen.getByRole("button", { name: "← Retour" }));
    expect(titreEtape()).toBe("Dans quel univers ?");
    expect(screen.getByRole("button", { name: /^Photo/ }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "← Retour" }));
    expect(screen.getByRole("button", { name: /Je cherche/ }).getAttribute("aria-pressed")).toBe("true");
    expect(cache("titre")).toBe("Photographe pour le gala");
  });

  test("depuis l'aperçu, un raccourci ramène à l'étape à corriger", () => {
    ouvrir();
    jusquAuTexte();
    remplir();
    versApercu();
    fireEvent.click(screen.getByRole("button", { name: /Photo/ }));
    expect(titreEtape()).toBe("Dans quel univers ?");
  });

  test("une erreur du serveur ramène à l'étape du champ, avec son message", async () => {
    const action = vi.fn<Action>(async () => ({
      statut: "saisie",
      valeurs: { type: "cherche", categorie: "photo", titre: "Photographe pour le gala", description: "Je cherche un photographe pour le gala." },
      erreurs: { description: "Pas de coordonnées dans l’annonce (vu par le serveur)." },
    }));
    ouvrir(action);
    jusquAuTexte();
    remplir();
    versApercu();
    await envoyer();
    expect(titreEtape()).toBe("Raconte-nous tout");
    expect(screen.getByText("Pas de coordonnées dans l’annonce (vu par le serveur).")).toBeDefined();
    expect((screen.getByLabelText("Description") as HTMLTextAreaElement).value).toBe("Je cherche un photographe pour le gala.");
  });

  test("refus général (10 annonces ouvertes) : message clair sur l'aperçu", async () => {
    const action = vi.fn<Action>(async () => ({ statut: "saisie", message: "Tu as déjà 10 annonces ouvertes : clos-en une avant d’en publier une autre." }));
    ouvrir(action);
    jusquAuTexte();
    remplir();
    versApercu();
    await envoyer();
    expect(titreEtape()).toBe("Prêt à publier ?");
    expect(screen.getByRole("alert").textContent).toContain("Tu as déjà 10 annonces ouvertes");
  });

  test("serveur injoignable (réseau coupé) : message clair, la saisie est gardée, jamais de page blanche", async () => {
    const action = vi.fn<Action>(async () => {
      throw new TypeError("Failed to fetch");
    });
    ouvrir(action);
    jusquAuTexte();
    remplir();
    versApercu();
    await envoyer();
    expect(screen.getByRole("alert").textContent).toContain("Connexion impossible pour le moment");
    expect(cache("titre")).toBe("Photographe pour le gala");
  });

  test("pendant l'envoi, le bouton est désactivé (pas de double publication) et l'attente est annoncée", async () => {
    let finir: (e: EtatPublication) => void = () => {};
    const action = vi.fn<Action>(() => new Promise((r) => (finir = r)));
    ouvrir(action);
    jusquAuTexte();
    remplir();
    versApercu();
    await envoyer();
    expect((screen.getByRole("button", { name: /Publication/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Publication de ton annonce en cours…")).toBeDefined();
    await act(async () => finir({ statut: "saisie" }));
  });
});
