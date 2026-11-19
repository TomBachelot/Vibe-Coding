import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("../src/lib/compte", () => ({ lireCompte: async () => null }));
vi.mock("../src/components/BadgeNotifications", () => ({ default: () => null }));

import MentionsLegales, { metadata as metaMentions } from "../src/app/mentions-legales/page";
import Confidentialite, { metadata as metaConfidentialite } from "../src/app/confidentialite/page";

afterEach(cleanup);

// D6 (fiche, « Partout ») : les pages Mentions légales et Confidentialité existent ; la seconde liste les données
// gardées et leur durée (jusqu'à suppression du compte), la lecture du CV sur le serveur de Trokéo, sans l'envoyer ailleurs, puis son oubli, et
// l'usage de statistiques sans cookie.
describe("pages légales", () => {
  test("mentions légales : éditeur (projet étudiant), hébergeur avec son adresse, lien vers la confidentialité", () => {
    render(<MentionsLegales />);
    expect(metaMentions.title).toBe("Mentions légales");
    expect(screen.getByRole("heading", { level: 1, name: "Mentions légales" })).toBeDefined();
    const texte = document.body.textContent ?? "";
    expect(texte).toMatch(/projet étudiant non professionnel/);
    expect(texte).toMatch(/Vercel Inc\., 440 N Barranca Ave, Suite 4133, Covina, CA 91723, États-Unis/);
    expect(screen.getByRole("link", { name: "page Confidentialité" }).getAttribute("href")).toBe("/confidentialite");
    expect(texte).not.toMatch(/\bESD\b/);
  });

  test("confidentialité : données gardées jusqu'à la suppression du compte, CV lu sur le serveur de Trokéo puis oublié, statistiques sans cookie", () => {
    render(<Confidentialite />);
    expect(metaConfidentialite.title).toBe("Confidentialité");
    const texte = document.body.textContent ?? "";
    for (const donnee of ["Ton compte", "Ton profil public", "Tes coordonnées", "Tes annonces", "Tes demandes de contact"]) expect(texte).toContain(donnee);
    expect(texte).toMatch(/gardé jusqu’à la suppression de ton compte/);
    expect(texte).toMatch(/IA de Trokéo est faite maison/);
    expect(texte).toMatch(/n’envoie rien à un autre service/);
    expect(texte).toMatch(/jamais enregistré/);
    expect(texte).not.toMatch(/Anthropic/);
    expect(screen.getByRole("heading", { level: 2, name: "Statistiques sans cookie" })).toBeDefined();
    expect(texte).toMatch(/sans cookie/);
    expect(texte).toMatch(/cnil\.fr/);
  });

  test("chaque section a son titre (navigation au clavier et lecteurs d'écran)", () => {
    render(<Confidentialite />);
    expect(screen.getAllByRole("heading", { level: 2 }).length).toBeGreaterThanOrEqual(7);
  });
});
