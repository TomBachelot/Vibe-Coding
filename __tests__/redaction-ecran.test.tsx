import { afterEach, describe, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("../src/components/Objets3D", () => ({ default: ({ children }: { children?: React.ReactNode }) => <div>{children}</div> }));

import ParcoursPublier from "../src/app/annonces/publier/ParcoursPublier";
import type { EtatPublication } from "../src/lib/publier";
import { MESSAGES_REDACTION, type EtatRedaction } from "../src/lib/redaction";

afterEach(cleanup);

// « Publier » avec l'IA de rédaction (D4, D5) : un bouton sur la première étape, les 4 étapes inchangées.
const action = vi.fn(async (): Promise<EtatPublication> => ({ statut: "saisie" }));
const parcours = (rediger: (t: string) => Promise<EtatRedaction>, disponible = true) =>
  render(<ParcoursPublier action={action} prenom="Léa" campus="Paris" ia={{ rediger, disponible, reste: 20 }} />);
const champs = () => Object.fromEntries(["type", "categorie", "titre", "description"].map((n) => [n, (document.querySelector(`input[name="${n}"]`) as HTMLInputElement).value]));

async function demander(texte: string) {
  fireEvent.click(screen.getByRole("button", { name: /Rédiger avec l’IA/ }));
  fireEvent.change(screen.getByLabelText("Décris ton annonce en vrac (2 ou 3 phrases)"), { target: { value: texte } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Proposer mon annonce" }));
  });
}

describe("Publier : rédiger avec l'IA", () => {
  test("sans l'IA, la première étape reste celle d'avant (aucun bouton IA)", () => {
    render(<ParcoursPublier action={action} />);
    expect(screen.queryByRole("button", { name: /Rédiger avec l’IA/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Je propose/ })).toBeDefined();
  });

  test("le panneau s'ouvre au clic (annoncé aux lecteurs d'écran), avec un libellé visible", () => {
    parcours(vi.fn());
    const bouton = screen.getByRole("button", { name: /Rédiger avec l’IA/ });
    expect(bouton.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(bouton);
    expect(bouton.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByLabelText("Décris ton annonce en vrac (2 ou 3 phrases)")).toBeDefined();
    expect(screen.getByText("Il te reste 20 rédactions par l’IA aujourd’hui (20 par jour).")).toBeDefined();
  });

  test("proposition complète : formulaire pré-rempli, aperçu affiché, rien n'est publié avant « Publier »", async () => {
    const valeurs = { type: "propose", categorie: "photo", titre: "Photos de tes soirées", description: "Je fais des photos de soirées avec mon reflex, retouches comprises." };
    const rediger = vi.fn(async () => ({ ok: true as const, valeurs, incomplet: false, reste: 19 }));
    parcours(rediger);
    await demander("Je fais des photos de soirées, j'ai un reflex");
    expect(rediger).toHaveBeenCalledWith("Je fais des photos de soirées, j'ai un reflex");
    expect(screen.getByRole("heading", { level: 1, name: "Prêt à publier ?" })).toBeDefined();
    expect(screen.getByText(/L’IA a pré-rempli ton annonce/)).toBeDefined();
    expect(champs()).toEqual(valeurs);
    expect(action).not.toHaveBeenCalled();
  });

  test("proposition incomplète : on va à l'étape du champ resté vide (ici l'univers)", async () => {
    const rediger = vi.fn(async () => ({ ok: true as const, valeurs: { type: "cherche", categorie: "", titre: "Une coloc près du campus", description: "Je cherche une coloc près du campus pour janvier." }, incomplet: true, reste: 18 }));
    parcours(rediger);
    await demander("je cherche une coloc près du campus");
    expect(screen.getByRole("heading", { level: 1, name: "Dans quel univers ?" })).toBeDefined();
  });

  test("IA en panne : message clair, et le texte peut devenir la description (solution sans IA)", async () => {
    parcours(vi.fn(async () => ({ ok: false as const, message: MESSAGES_REDACTION.panne, reste: 19 })));
    await demander("Je donne des cours de guitare le mardi soir.");
    expect(screen.getByRole("alert").textContent).toContain(MESSAGES_REDACTION.panne);
    fireEvent.click(screen.getByRole("button", { name: "Garder mon texte comme description" }));
    expect(champs().description).toBe("Je donne des cours de guitare le mardi soir.");
  });

  test("texte trop court : refusé à l'écran, sans appel", async () => {
    const rediger = vi.fn();
    parcours(rediger);
    await demander("coloc");
    expect(screen.getByRole("alert").textContent).toBe(MESSAGES_REDACTION.court);
    expect(rediger).not.toHaveBeenCalled();
  });

  test("IA pas encore disponible : explication, les étapes à la main restent là", () => {
    parcours(vi.fn(), false);
    fireEvent.click(screen.getByRole("button", { name: /Rédiger avec l’IA/ }));
    expect(screen.getByText(MESSAGES_REDACTION.indisponible)).toBeDefined();
    expect(screen.queryByLabelText("Décris ton annonce en vrac (2 ou 3 phrases)")).toBeNull();
  });
});
