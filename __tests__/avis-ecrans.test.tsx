import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import FormulaireAvis from "../src/app/demandes/[id]/FormulaireAvis";
import { AVIS_COMMENTAIRE_MAX, moyenne, profilDExemple, validerAvis } from "../src/lib/avis";

// Avis (lot H) : règles partagées par l'écran et le serveur, et formulaire. La base applique les mêmes règles et
// pose elle-même la personne notée (migration-avis, avec Sam, Léa et Intrus).
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const DEMANDE = "8f6c2a3e-1b4d-4c5e-9f00-112233445566";

describe("Règles d'un avis", () => {
  test("note entière de 1 à 5", () => {
    for (const n of [1, 3, 5, "4"]) expect(validerAvis(n, "").erreur).toBeUndefined();
    for (const n of [0, 6, 2.5, "", null, "abc"]) expect(validerAvis(n, "").erreur).toBe("Choisis une note de 1 à 5.");
  });

  test("commentaire facultatif, nettoyé, 300 caractères au plus (emojis comptés comme 1)", () => {
    expect(validerAvis(5, "   ").commentaire).toBeNull();
    expect(validerAvis(5, "  Top\u0007 !  ").commentaire).toBe("Top !");
    expect(validerAvis(5, "😀".repeat(AVIS_COMMENTAIRE_MAX)).erreur).toBeUndefined();
    expect(validerAvis(5, "a".repeat(AVIS_COMMENTAIRE_MAX + 1)).erreur).toMatch(/300 caractères au plus/);
  });

  test("jamais de coordonnées : il s'affiche sur le profil public", () => {
    expect(validerAvis(4, "Appelle-le au 06 12 34 56 78").erreur).toMatch(/Pas de coordonnées/);
    expect(validerAvis(4, "écris à sam@mail-esd.com").erreur).toMatch(/Pas de coordonnées/);
  });

  test("moyenne à une décimale, rien sans avis", () => {
    expect(moyenne([])).toBeNull();
    expect(moyenne([{ note: 4 }, { note: 5 }])).toBe("4,5");
    expect(moyenne([{ note: 5 }, { note: 5 }])).toBe("5");
  });

  test("un profil qui a reçu un avis d'exemple est un profil d'exemple (pastille sur sa page)", () => {
    const avis = { note: 5, commentaire: null, prenom_auteur: "Nora", cree_le: "2026-12-10T10:00:00Z" };
    expect(profilDExemple([])).toBe(false);
    expect(profilDExemple([{ ...avis, exemple: false }])).toBe(false);
    expect(profilDExemple([{ ...avis, exemple: false }, { ...avis, exemple: true }])).toBe(true);
  });
});

describe("Formulaire d'avis", () => {
  test("note au clavier ou au clic, compteur, puis publié : plus de formulaire", async () => {
    const action = vi.fn(async () => ({ statut: "publie" as const, note: 4, commentaire: "Super shooting" }));
    render(<FormulaireAvis demande={DEMANDE} prenomAutre="Sam" action={action} existant={null} />);
    expect(screen.getByText("Ton avis sur Sam")).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    fireEvent.click(screen.getByLabelText("4 sur 5 : Très bien"));
    expect((screen.getByLabelText("4 sur 5 : Très bien") as HTMLInputElement).checked).toBe(true);
    const champ = screen.getByLabelText(/Un mot sur l’échange/);
    fireEvent.change(champ, { target: { value: "Super shooting" } });
    expect(screen.getByText("14 / 300")).toBeTruthy();
    expect(action).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Publier mon avis" }));
    expect(await screen.findByText("« Super shooting »")).toBeTruthy();
    const donnees = (action.mock.calls[0] as unknown as [unknown, FormData])[1];
    expect(donnees.get("note")).toBe("4");
    expect(donnees.get("demande")).toBe(DEMANDE);
    expect(screen.queryByRole("button", { name: "Publier mon avis" })).toBeNull();
    expect(screen.getByText(/Un avis ne se modifie pas/)).toBeTruthy();
  });

  test("avis déjà laissé : affiché, sans formulaire", () => {
    render(<FormulaireAvis demande={DEMANDE} prenomAutre="Léa" action={vi.fn()} existant={{ note: 5, commentaire: null }} />);
    expect(screen.getByRole("img", { name: "5 sur 5" })).toBeTruthy();
    expect(screen.getByText("Sans commentaire.")).toBeTruthy();
    expect(screen.queryByRole("radio")).toBeNull();
  });

  test("refus du serveur ou réseau coupé : un message, la saisie reste", async () => {
    const action = vi.fn(async () => {
      throw new Error("fetch failed");
    });
    render(<FormulaireAvis demande={DEMANDE} prenomAutre="Sam" action={action} existant={null} />);
    fireEvent.click(screen.getByLabelText("5 sur 5 : Parfait"));
    fireEvent.click(screen.getByRole("button", { name: "Publier mon avis" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toMatch(/Connexion impossible/);
    await waitFor(() => expect(screen.getByRole("button", { name: "Publier mon avis" })).toBeTruthy());
  });
});
