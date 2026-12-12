import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import DeuxVolets, { type LigneAnnonce } from "../src/app/annonces/DeuxVolets";

// Liste des annonces en deux volets (12/11) : sur ordinateur, un clic ouvre l'annonce à droite sans changer de
// page ; sur téléphone, ou avec une touche (nouvel onglet), la ligne reste un lien ordinaire vers la fiche.
const A: LigneAnnonce = { id: "00000000-0000-4000-8000-000000000001", type: "propose", categorie: "photo", titre: "Photos de soirées", description: "Reflex, retouches sous 48 h.", prenom: "Sam", quand: "il y a 2 h" };
const B: LigneAnnonce = { id: "00000000-0000-4000-8000-000000000002", type: "cherche", categorie: "logement-coloc", titre: "<script>alert(1)</script> Coloc", description: "Chambre à 10 min.", prenom: "Léa", quand: "il y a 5 h" };

let ordinateur = true;
beforeEach(() => {
  ordinateur = true;
  vi.stubGlobal("matchMedia", (requete: string) => ({ matches: ordinateur && requete.includes("min-width: 64rem"), media: requete, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const apercu = () => within(screen.getByRole("region", { name: /./ }));

describe("annonces en deux volets", () => {
  test("chaque ligne est un lien vers la fiche ; la première annonce est ouverte à droite, avec le seul bouton « Demander le contact »", () => {
    render(<DeuxVolets annonces={[A, B]} />);
    const liste = within(screen.getByRole("list", { name: "Annonces" }));
    expect(liste.getByRole("link", { name: "Voir l’annonce : Photos de soirées" }).getAttribute("href")).toBe(`/annonces/${A.id}`);
    expect(apercu().getByRole("heading", { level: 2 }).textContent).toBe("Photos de soirées");
    expect(apercu().getByRole("link", { name: "Demander le contact" }).getAttribute("href")).toBe(`/annonces/${A.id}#contact`);
    // Un seul bouton (12/12, ton choix) : plus de lien « Ouvrir l’annonce » qui menait à la même page
    expect(apercu().queryByRole("link", { name: "Ouvrir l’annonce" })).toBeNull();
  });

  test("ordinateur : un clic ouvre l'annonce à droite sans quitter la page ; un titre « <script> » reste du texte", () => {
    const { container } = render(<DeuxVolets annonces={[A, B]} />);
    const lien = screen.getByRole("link", { name: "Voir l’annonce : <script>alert(1)</script> Coloc" });
    const evenement = fireEvent.click(lien);
    expect(evenement).toBe(false); // navigation empêchée
    expect(apercu().getByRole("heading", { level: 2 }).textContent).toBe("<script>alert(1)</script> Coloc");
    expect(apercu().getByText("Chambre à 10 min.")).toBeDefined();
    expect(container.querySelector("script")).toBeNull();
  });

  test("téléphone, ou Ctrl/Cmd (nouvel onglet) : la ligne ouvre la fiche, comme un lien ordinaire", () => {
    ordinateur = false;
    render(<DeuxVolets annonces={[A, B]} />);
    const lien = screen.getByRole("link", { name: "Voir l’annonce : <script>alert(1)</script> Coloc" });
    expect(fireEvent.click(lien)).toBe(true);
    cleanup();
    ordinateur = true;
    render(<DeuxVolets annonces={[A, B]} />);
    expect(fireEvent.click(screen.getByRole("link", { name: "Voir l’annonce : <script>alert(1)</script> Coloc" }), { ctrlKey: true })).toBe(true);
    expect(apercu().getByRole("heading", { level: 2 }).textContent).toBe("Photos de soirées");
  });

  test("aucune coordonnée : seuls le prénom, le texte de l'annonce et sa date s'affichent", () => {
    render(<DeuxVolets annonces={[A]} />);
    expect(document.body.textContent).not.toMatch(/@|\b0[67](\s?\d{2}){4}\b/);
  });
});

describe("annonces d'exemple (simulation du 19/11)", () => {
  test("une annonce d'exemple porte la pastille « Exemple », dans la liste et dans l'aperçu ; les autres non", () => {
    render(<DeuxVolets annonces={[{ ...A, exemple: true }, B]} />);
    const lignes = within(screen.getByRole("list", { name: "Annonces" })).getAllByRole("listitem");
    expect(within(lignes[0]).getByText("Exemple")).toBeDefined();
    expect(within(lignes[1]).queryByText("Exemple")).toBeNull();
    expect(apercu().getByText("Exemple")).toBeDefined();
  });
});
