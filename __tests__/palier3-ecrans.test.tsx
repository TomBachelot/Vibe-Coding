import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import Suggestions from "../src/app/annonces/[id]/Suggestions";
import PhotoAnnonce from "../src/app/annonces/[id]/PhotoAnnonce";
import { MESSAGES_PHOTO } from "../src/lib/photo";

// Écrans du palier 3 (lot G) : personnes suggérées et invitations, photo d'annonce. Les règles elles-mêmes sont
// prouvées dans la base (migration-palier3, migration-photos) et par les bancs d'essai (ia-banc-suggestion,
// photo-regles) ; ici, ce que l'écran montre et quand il appelle le serveur.
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const ANNONCE = "8f6c2a3e-1b4d-4c5e-9f00-112233445566";
const SAM = "11111111-1111-4111-8111-111111111111";
const SAM_SUGGERE = { profil: SAM, prenom: "Sam", raison: "A « Photographie » dans ses compétences : ce que demande ton annonce.", competences: ["Photographie", "Retouche photo"] };

describe("Personnes suggérées", () => {
  test("rien n'est cherché sans clic ; puis Sam, sa raison, et « Inviter » (un autre clic)", async () => {
    const chercher = vi.fn(async () => ({ statut: "ok" as const, suggestions: [SAM_SUGGERE], invites: [] }));
    const inviter = vi.fn(async () => ({ ok: true as const }));
    render(<Suggestions annonce={ANNONCE} chercher={chercher} inviter={inviter} />);
    expect(chercher).not.toHaveBeenCalled();
    expect(screen.getByText(/jamais leurs coordonnées/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voir les personnes suggérées" }));
    expect(await screen.findByText("Sam")).toBeTruthy();
    expect(screen.getByText(SAM_SUGGERE.raison)).toBeTruthy();
    expect(inviter).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Inviter Sam" }));
    await waitFor(() => expect(screen.getByText("Invité·e")).toBeTruthy());
    expect(inviter).toHaveBeenCalledWith(ANNONCE, SAM);
  });

  test("déjà invité : plus de bouton", async () => {
    render(<Suggestions annonce={ANNONCE} chercher={async () => ({ statut: "ok", suggestions: [SAM_SUGGERE], invites: [SAM] })} inviter={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les personnes suggérées" }));
    expect(await screen.findByText("Invité·e")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Inviter Sam" })).toBeNull();
  });

  test("IA en panne ou limite atteinte : un message clair, et la liste triée par univers quand même", async () => {
    render(<Suggestions annonce={ANNONCE} chercher={async () => ({ statut: "secours", suggestions: [SAM_SUGGERE], invites: [], message: "L’IA ne répond pas : voici les profils triés par univers, sans l’IA." })} inviter={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les personnes suggérées" }));
    expect(await screen.findByText(/L’IA ne répond pas/)).toBeTruthy();
    expect(screen.getByText("Sam")).toBeTruthy();
  });

  test("personne à suggérer, ou réseau coupé : jamais une page blanche", async () => {
    const { unmount } = render(<Suggestions annonce={ANNONCE} chercher={async () => ({ statut: "vide", suggestions: [], invites: [] })} inviter={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir les personnes suggérées" }));
    expect(await screen.findByText(/Personne sur ton campus/)).toBeTruthy();
    unmount();
    render(
      <Suggestions
        annonce={ANNONCE}
        chercher={async () => {
          throw new Error("fetch failed");
        }}
        inviter={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Voir les personnes suggérées" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Connexion impossible/);
    expect(screen.getByRole("button", { name: "Voir les personnes suggérées" })).toBeTruthy();
  });
});

describe("Photo de l'annonce", () => {
  const fichier = (nom: string, type: string, taille: number) => {
    const f = new File(["x"], nom, { type });
    Object.defineProperty(f, "size", { value: taille });
    return f;
  };

  test("libellé visible, types et taille annoncés ; un fichier trop lourd ou un PDF est signalé tout de suite", () => {
    render(<PhotoAnnonce annonce={ANNONCE} aPhoto={false} deposer={vi.fn()} retirer={vi.fn()} />);
    const champ = screen.getByLabelText("Ajouter une photo (facultatif)") as HTMLInputElement;
    expect(champ.accept).toBe("image/jpeg,image/png,image/webp");
    expect(screen.getByText(/position GPS/)).toBeTruthy();
    fireEvent.change(champ, { target: { files: [fichier("vacances.jpg", "image/jpeg", 3 * 1024 * 1024)] } });
    expect(screen.getByRole("alert").textContent).toBe(MESSAGES_PHOTO.trop);
    expect((screen.getByRole("button", { name: "Ajouter la photo" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(champ, { target: { files: [fichier("cv.jpg", "application/pdf", 1000)] } });
    expect(screen.getByRole("alert").textContent).toBe(MESSAGES_PHOTO.format);
    fireEvent.change(champ, { target: { files: [fichier("photo.webp", "image/webp", 1000)] } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("avec une photo : la remplacer ou la retirer", () => {
    render(<PhotoAnnonce annonce={ANNONCE} aPhoto deposer={vi.fn()} retirer={vi.fn()} />);
    expect(screen.getByLabelText("Remplacer la photo")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retirer la photo" })).toBeTruthy();
  });
});
