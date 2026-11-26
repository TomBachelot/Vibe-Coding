import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";

// L'action serveur (Supabase) n'est pas lancée ici : on teste l'écran
vi.mock("../src/app/inscription/actions", () => ({ sInscrire: vi.fn() }));

import * as page from "../src/app/inscription/page";
import FormulaireInscription from "../src/app/inscription/FormulaireInscription";
import type { EtatInscription } from "../src/lib/inscription";

type Action = (etat: EtatInscription, donnees: FormData) => Promise<EtatInscription>;

beforeEach(() => {
  delete document.documentElement.dataset.theme;
});
afterEach(cleanup);

async function envoyer(action: Action, champs: { prenom?: string; email?: string; motDePasse?: string } = {}) {
  render(<FormulaireInscription action={action} />);
  if (champs.prenom !== undefined) fireEvent.change(screen.getByLabelText("Prénom"), { target: { value: champs.prenom } });
  if (champs.email !== undefined) fireEvent.change(screen.getByLabelText("Email"), { target: { value: champs.email } });
  if (champs.motDePasse !== undefined) fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: champs.motDePasse } });
  await act(async () => {
    fireEvent.submit(screen.getByRole("button", { name: "Créer mon compte" }).closest("form")!);
  });
}

describe("page d'inscription", () => {
  test("titre « Créer mon compte », titre d'onglet « Inscription », logo et bouton soleil/lune", () => {
    const Page = page.default;
    render(<Page />);
    expect(screen.getByRole("heading", { level: 1, name: "Créer mon compte" })).toBeDefined();
    expect(page.metadata.title).toBe("Inscription");
    expect(screen.getByRole("link", { name: "Trokéo, accueil" }).getAttribute("href")).toBe("/accueil");
    expect(screen.getByRole("button", { name: /Passer en thème/ })).toBeDefined();
  });

  test("sur téléphone, 16 px entre l'en-tête (bouton soleil/lune) et le haut de la feuille", () => {
    const Page = page.default;
    const { container } = render(<Page />);
    expect(container.querySelector("header")!.classList.contains("pb-4")).toBe(true);
  });

  test("un seul logo et un seul bouton soleil/lune dans la page (ils se placent selon l'écran)", () => {
    const Page = page.default;
    render(<Page />);
    expect(screen.getAllByRole("link", { name: "Trokéo, accueil" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /Passer en thème/ })).toHaveLength(1);
  });

  test("sur ordinateur, un panneau vert rappelle Trokéo : accroche et 3 étapes, mot géant décoratif et immobile", () => {
    const Page = page.default;
    const { container } = render(<Page />);
    const panneau = container.querySelector("aside.panneau-inscription") as HTMLElement;
    expect(panneau).not.toBeNull();
    expect(within(panneau).getByText("Troque tes talents.")).toBeDefined();
    const etapes = within(panneau).getByRole("list", { name: "Comment ça marche" });
    expect(within(etapes).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      expect.stringContaining("Publie"),
      expect.stringContaining("Demande"),
      expect.stringContaining("Échange"),
    ]);
    const mot = panneau.querySelector(".mot-geant");
    expect(mot?.getAttribute("aria-hidden")).toBe("true");
    expect(mot?.classList.contains("mot-panneau")).toBe(true);
    // Le titre de la page reste « Créer mon compte » : le mot géant n'est pas un titre
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Créer mon compte"]);
  });

  test("sur téléphone, le formulaire occupe toute la hauteur de la feuille (les liens du bas descendent) ; sur ordinateur, il reste centré", () => {
    const Page = page.default;
    const { container } = render(<Page />);
    const enveloppe = container.querySelector("main")!.firstElementChild as HTMLElement;
    expect(enveloppe.contains(screen.getByRole("button", { name: "Créer mon compte" }))).toBe(true);
    for (const classe of ["flex", "flex-1", "flex-col", "md:flex-none", "md:block"]) expect(enveloppe.classList.contains(classe), classe).toBe(true);
  });

  test("sur téléphone, un espace élastique précède chaque champ et le bouton (décoratif, ignoré des lecteurs d'écran)", () => {
    const { container } = render(<FormulaireInscription action={vi.fn()} />);
    const espaces = [...container.querySelectorAll(".espace-tel")];
    expect(espaces).toHaveLength(4);
    for (const e of espaces) expect(e.getAttribute("aria-hidden")).toBe("true");
    expect(espaces[3].nextElementSibling?.tagName === "NOSCRIPT" || espaces[3].nextElementSibling?.getAttribute("type") === "submit").toBe(true);
  });

  test("trois champs avec un libellé visible et l'aide de saisie du navigateur (gestionnaire de mots de passe)", () => {
    render(<FormulaireInscription action={vi.fn()} />);
    const attendus: [string, string, string][] = [
      ["Prénom", "text", "given-name"],
      ["Email", "email", "email"],
      ["Mot de passe", "password", "new-password"],
    ];
    for (const [libelle, type, autocomplete] of attendus) {
      const champ = screen.getByLabelText(libelle);
      expect(champ.getAttribute("type"), libelle).toBe(type);
      expect(champ.getAttribute("autocomplete"), libelle).toBe(autocomplete);
      expect(champ.hasAttribute("required"), libelle).toBe(true);
    }
    // Messages en français de l'appli plutôt que les bulles du navigateur
    expect(screen.getByRole("button", { name: "Créer mon compte" }).closest("form")!.noValidate).toBe(true);
  });

  test("plus d'indications permanentes sous les libellés (ni « visible de tous », ni « jamais affiché »), un lien vers la confidentialité", () => {
    render(<FormulaireInscription action={vi.fn()} />);
    expect(screen.queryByText(/visible de tous/)).toBeNull();
    expect(screen.queryByText(/jamais affiché/)).toBeNull();
    expect(screen.getByRole("link", { name: "Confidentialité" }).getAttribute("href")).toBe("/confidentialite");
  });

  test("l'aide de l'email s'adapte pendant la saisie, jusqu'à l'adresse de l'école", () => {
    render(<FormulaireInscription action={vi.fn()} />);
    const email = screen.getByLabelText("Email");
    const aide = () => document.getElementById(email.getAttribute("aria-describedby")!.split(" ").find((id) => id.endsWith("-aide"))!)!;
    expect(aide().textContent).toBe("");
    expect(aide().getAttribute("aria-live")).toBe("polite");
    fireEvent.change(email, { target: { value: "lea" } });
    expect(aide().textContent).toBe("Ajoute @mail-esd.com ou @mail-esp.com");
    fireEvent.change(email, { target: { value: "lea@mail-e" } });
    expect(aide().textContent).toBe("Continue : @mail-esd.com ou @mail-esp.com");
    fireEvent.change(email, { target: { value: "lea@gmail.com" } });
    expect(aide().textContent).toBe("Seulement les adresses @mail-esd.com et @mail-esp.com");
    fireEvent.change(email, { target: { value: "lea@mail-esd.com" } });
    expect(aide().textContent).toBe("Adresse de l’école");
    expect(aide().getAttribute("data-ok")).toBe("true");
  });

  test("une coche apparaît dans chaque champ dès qu'il est bon, et disparaît s'il ne l'est plus", () => {
    render(<FormulaireInscription action={vi.fn()} />);
    const coche = (libelle: string) => screen.getByLabelText(libelle).closest(".champ-bloc")!.getAttribute("data-ok");
    expect([coche("Prénom"), coche("Email"), coche("Mot de passe")]).toEqual(["false", "false", "false"]);
    fireEvent.change(screen.getByLabelText("Prénom"), { target: { value: "Léa" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "lea@mail-esd.com" } });
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "Trokeo-2026!" } });
    expect([coche("Prénom"), coche("Email"), coche("Mot de passe")]).toEqual(["true", "true", "true"]);
    fireEvent.change(screen.getByLabelText("Prénom"), { target: { value: "Léa 06" } });
    expect(coche("Prénom")).toBe("false");
  });

  test("le bouton s'allume quand tout est bon ; avant, il reste cliquable (pour afficher les erreurs)", () => {
    render(<FormulaireInscription action={vi.fn()} />);
    const bouton = screen.getByRole("button", { name: "Créer mon compte" });
    expect(bouton.getAttribute("data-pret")).toBe("false");
    expect(bouton.hasAttribute("disabled")).toBe(false);
    fireEvent.change(screen.getByLabelText("Prénom"), { target: { value: "Léa" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "lea@mail-esd.com" } });
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "Trokeo-2026!" } });
    // Le campus manque encore (05/11)
    expect(bouton.getAttribute("data-pret")).toBe("false");
    fireEvent.change(screen.getByLabelText("Campus"), { target: { value: "nantes" } });
    expect(bouton.getAttribute("data-pret")).toBe("true");
  });

  test("campus : liste des 6 campus ESP, aucun choisi d'avance ; erreur en quittant la liste sans choisir", () => {
    render(<FormulaireInscription action={vi.fn()} />);
    const liste = screen.getByLabelText("Campus") as HTMLSelectElement;
    expect(liste.name).toBe("campus");
    expect(liste.value).toBe("");
    expect([...liste.options].filter((o) => !o.disabled).map((o) => `${o.value}=${o.textContent}`)).toEqual([
      "paris=Paris",
      "lyon=Lyon",
      "bordeaux=Bordeaux",
      "toulouse=Toulouse",
      "nantes=Nantes",
      "lille=Lille",
    ]);
    fireEvent.blur(liste);
    expect(liste.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Choisis ton campus.")).toBeDefined();
  });

  test("une erreur ne s'affiche jamais pendant la frappe : seulement en quittant le champ, puis elle suit la correction", () => {
    render(<FormulaireInscription action={vi.fn()} />);
    const prenom = screen.getByLabelText("Prénom");
    fireEvent.change(prenom, { target: { value: "Léa06" } });
    expect(prenom.getAttribute("aria-invalid")).toBe("false");
    fireEvent.blur(prenom);
    expect(prenom.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/ne peut contenir que des lettres/)).toBeDefined();
    fireEvent.change(prenom, { target: { value: "Léa" } });
    expect(prenom.getAttribute("aria-invalid")).toBe("false");
    expect(screen.queryByText(/ne peut contenir que des lettres/)).toBeNull();
    // Un champ vide qu'on quitte sans rien taper n'est pas une erreur
    const email = screen.getByLabelText("Email");
    fireEvent.focus(email);
    fireEvent.blur(email);
    expect(email.getAttribute("aria-invalid")).toBe("false");
  });

  test("une seule action citron, et un lien vers la connexion", () => {
    const { container } = render(<FormulaireInscription action={vi.fn()} />);
    expect(container.querySelectorAll(".btn-citron")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "J’ai déjà un compte" }).getAttribute("href")).toBe("/connexion");
  });

  test("les 5 règles du mot de passe se cochent pendant la saisie", () => {
    render(<FormulaireInscription action={vi.fn()} />);
    const liste = screen.getByRole("list", { name: "Ton mot de passe contient" });
    const coches = () => within(liste).getAllByRole("listitem").map((li) => li.getAttribute("data-ok"));
    expect(coches()).toEqual(["false", "false", "false", "false", "false"]);
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "motdepasse12" } });
    expect(coches()).toEqual(["true", "true", "false", "true", "false"]);
  });

  test("« Afficher » montre puis cache le mot de passe", () => {
    render(<FormulaireInscription action={vi.fn()} />);
    const bouton = screen.getByRole("button", { name: "Afficher le mot de passe" });
    expect(bouton.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(bouton);
    expect(screen.getByLabelText("Mot de passe").getAttribute("type")).toBe("text");
    expect(bouton.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(bouton);
    expect(screen.getByLabelText("Mot de passe").getAttribute("type")).toBe("password");
  });

  test("les erreurs s'affichent sous leur champ, reliées à lui, et le curseur va sur la première", async () => {
    const action: Action = async () => ({
      statut: "saisie",
      valeurs: { prenom: "Léa", email: "lea.exemple.fr" },
      erreurs: { email: "Ton email doit contenir un @, par exemple prenom@exemple.fr.", motDePasse: "Il manque : une majuscule." },
    });
    await envoyer(action, { motDePasse: "motdepasse12" });
    const email = screen.getByLabelText("Email");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    const aide = document.getElementById(email.getAttribute("aria-describedby")!.split(" ").find((id) => id.includes("erreur"))!);
    expect(aide?.textContent).toContain("doit contenir un @");
    expect(screen.getByLabelText("Mot de passe").getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByLabelText("Prénom").getAttribute("aria-invalid")).toBe("false");
    expect(document.activeElement).toBe(email);
    // Le prénom et l'email saisis restent, le mot de passe aussi (il n'a jamais quitté l'écran)
    expect((screen.getByLabelText("Prénom") as HTMLInputElement).value).toBe("Léa");
    expect((email as HTMLInputElement).value).toBe("lea.exemple.fr");
    expect((screen.getByLabelText("Mot de passe") as HTMLInputElement).value).toBe("motdepasse12");
  });

  test("un message général (réseau, trop de demandes) s'affiche en alerte", async () => {
    await envoyer(async () => ({ statut: "saisie", message: "Connexion impossible : vérifie ta connexion, puis réessaie." }));
    expect(screen.getByRole("alert").textContent).toContain("Connexion impossible");
  });

  test("si le serveur ne répond pas du tout (réseau coupé), l'écran affiche un message au lieu de planter", async () => {
    await envoyer(async () => {
      throw new TypeError("Failed to fetch");
    }, { prenom: "Léa", email: "lea@exemple.fr", motDePasse: "Trokeo-2026!" });
    expect(screen.getByRole("alert").textContent).toContain("réessaie");
    expect((screen.getByLabelText("Prénom") as HTMLInputElement).value).toBe("Léa");
  });

  test("pendant l'envoi, le bouton est désactivé et l'attente est annoncée", async () => {
    let terminer: (etat: EtatInscription) => void = () => {};
    render(<FormulaireInscription action={() => new Promise((r) => (terminer = r))} />);
    await act(async () => {
      fireEvent.submit(screen.getByRole("button", { name: "Créer mon compte" }).closest("form")!);
    });
    const bouton = screen.getByRole("button", { name: /Création du compte/ });
    expect(bouton.hasAttribute("disabled")).toBe(true);
    await act(async () => terminer({ statut: "envoye", email: "lea@exemple.fr" }));
  });

  test("après l'envoi : « Vérifie ta boîte mail » avec l'adresse, et le formulaire disparaît", async () => {
    await envoyer(async () => ({ statut: "envoye", email: "lea@exemple.fr" }));
    const titre = screen.getByRole("heading", { name: "Vérifie ta boîte mail" });
    expect(document.activeElement).toBe(titre);
    expect(screen.getByText("lea@exemple.fr")).toBeDefined();
    expect(screen.queryByLabelText("Mot de passe")).toBeNull();
  });
});
