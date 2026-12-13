import { afterEach, describe, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

// Écrans du palier 2 (lot F) : règles des messages, liste des motifs identique à celle de la base, conversation
// (texte affiché comme du texte, envoi, erreurs) et fenêtre de signalement. Les règles elles-mêmes (accord,
// Intrus, limites, masquage, modérateur seul) sont prouvées dans la base : migration-messagerie et
// migration-moderation.

const envoyerMessage = vi.fn();
const lireConversation = vi.fn(async () => null);
vi.mock("../src/app/demandes/conversation", () => ({
  envoyerMessage: (...a: unknown[]) => envoyerMessage(...a),
  lireConversation: () => lireConversation(),
}));
const canal = { on: () => canal, subscribe: () => canal };
vi.mock("../src/lib/supabase/navigateur", () => ({
  clientNavigateur: () => ({ channel: () => canal, removeChannel: async () => {} }),
}));

import { fusionnerMessages, MESSAGE_CONVERSATION_MAX, validerTexteMessage, type Message } from "../src/lib/message";
import { libelleMotif, MOTIFS_SIGNALEMENT, SEUIL_MASQUAGE } from "../src/lib/signalement";
import Conversation from "../src/app/demandes/[id]/Conversation";
import Signaler from "../src/app/annonces/[id]/Signaler";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const MOI = "11111111-1111-4111-8111-111111111111";
const LEA = "22222222-2222-4222-8222-222222222222";
const DEMANDE = "8f6c2a3e-1b4d-4c5e-9f00-112233445566";
const migration = readFileSync("supabase/migrations/20261214120000_messagerie_moderation.sql", "utf8");

describe("Règles d'un message", () => {
  test("1 à 1 000 caractères, emojis comptés pour un, retours à la ligne gardés", () => {
    expect(validerTexteMessage("   ").erreur).toBeTruthy();
    expect(validerTexteMessage(null).erreur).toBeTruthy();
    expect(validerTexteMessage("a".repeat(MESSAGE_CONVERSATION_MAX)).erreur).toBeUndefined();
    expect(validerTexteMessage("a".repeat(MESSAGE_CONVERSATION_MAX + 1)).erreur).toMatch(/1 000/);
    expect(validerTexteMessage("📸".repeat(MESSAGE_CONVERSATION_MAX)).erreur).toBeUndefined();
    expect(validerTexteMessage("Salut\r\nça va ?").valeur).toBe("Salut\nça va ?");
  });

  test("les caractères de contrôle sont retirés, comme dans la base", () => {
    expect(validerTexteMessage("a\u0000b\u0007c").valeur).toBe("abc");
    expect(migration).toMatch(/char_length\(texte\) between 1 and 1000/);
  });

  test("les messages reçus s'ajoutent sans doublon, dans l'ordre d'envoi", () => {
    const a: Message = { id: "a", expediteur: MOI, texte: "1", cree_le: "2026-12-13T10:00:00Z" };
    const b: Message = { id: "b", expediteur: LEA, texte: "2", cree_le: "2026-12-13T10:01:00Z" };
    expect(fusionnerMessages([b], [a, b]).map((m) => m.id)).toEqual(["a", "b"]);
  });
});

describe("Motifs de signalement", () => {
  test("les 6 motifs de l'écran sont exactement ceux que la base accepte", () => {
    const base = migration.match(/motif in \(([^)]+)\)/)?.[1].match(/'([^']+)'/g)?.map((m) => m.slice(1, -1));
    expect(MOTIFS_SIGNALEMENT.map((m) => m.id)).toEqual(base);
    expect(MOTIFS_SIGNALEMENT).toHaveLength(6);
    expect(libelleMotif("inconnu")).toBe("Autre");
    expect(SEUIL_MASQUAGE).toBe(3);
  });
});

describe("Conversation", () => {
  const initiaux: Message[] = [
    { id: "m1", expediteur: LEA, texte: "<script>alert(1)</script> Coucou 👋", cree_le: "2026-12-13T10:00:00Z" },
    { id: "m2", expediteur: MOI, texte: "Salut Léa !", cree_le: "2026-12-13T10:02:00Z" },
  ];

  test("le texte s'affiche comme du texte, avec qui l'a écrit", () => {
    const { container } = render(<Conversation demande={DEMANDE} moi={MOI} prenomAutre="Léa" initiaux={initiaux} />);
    expect(screen.getByRole("heading", { name: "Conversation avec Léa" })).toBeTruthy();
    expect(screen.getByText("<script>alert(1)</script> Coucou 👋")).toBeTruthy();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector('.message-bulle[data-mien="true"]')?.textContent).toContain("Salut Léa !");
    expect(screen.getByLabelText("Ton message à Léa")).toBeTruthy();
  });

  test("conversation vide : une invitation à écrire le premier message", () => {
    render(<Conversation demande={DEMANDE} moi={MOI} prenomAutre="Léa" initiaux={[]} />);
    expect(screen.getByText(/Écris le premier message/)).toBeTruthy();
  });

  test("un message vide n'est pas envoyé ; un message valide s'ajoute au fil", async () => {
    envoyerMessage.mockResolvedValue({ ok: true, message: { id: "m3", expediteur: MOI, texte: "On se voit jeudi ?", cree_le: "2026-12-13T10:05:00Z" } });
    render(<Conversation demande={DEMANDE} moi={MOI} prenomAutre="Léa" initiaux={initiaux} />);
    fireEvent.click(screen.getByRole("button", { name: "Envoyer" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(envoyerMessage).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Ton message à Léa"), { target: { value: "On se voit jeudi ?" } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer" }));
    await waitFor(() => expect(screen.getByText("On se voit jeudi ?")).toBeTruthy());
    expect(envoyerMessage).toHaveBeenCalledWith(DEMANDE, "On se voit jeudi ?");
  });

  test("réseau coupé : un message clair, jamais une page blanche", async () => {
    envoyerMessage.mockRejectedValue(new Error("fetch failed"));
    render(<Conversation demande={DEMANDE} moi={MOI} prenomAutre="Léa" initiaux={initiaux} />);
    fireEvent.change(screen.getByLabelText("Ton message à Léa"), { target: { value: "Test" } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Connexion impossible/);
  });
});

describe("Signaler une annonce", () => {
  test("déjà signalée : plus de bouton, une phrase", () => {
    render(<Signaler action={vi.fn()} annonce={DEMANDE} deja />);
    expect(screen.queryByRole("button", { name: /Signaler/ })).toBeNull();
    expect(screen.getByText("Tu as signalé cette annonce.")).toBeTruthy();
  });

  test("la fenêtre propose les 6 motifs, chacun avec son libellé", () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
    render(<Signaler action={vi.fn()} annonce={DEMANDE} deja={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Signaler l’annonce" }));
    for (const m of MOTIFS_SIGNALEMENT) expect(screen.getByLabelText(m.libelle)).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(6);
  });
});
