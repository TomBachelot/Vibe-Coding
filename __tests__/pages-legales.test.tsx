import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("../src/lib/compte", () => ({ lireCompte: async () => null }));
vi.mock("../src/components/BadgeNotifications", () => ({ default: () => null }));

import MentionsLegales, { metadata as metaMentions } from "../src/app/mentions-legales/page";
import Confidentialite, { metadata as metaConfidentialite } from "../src/app/confidentialite/page";

afterEach(cleanup);

// D6 (fiche, « Partout ») : les pages Mentions légales et Confidentialité existent ; la seconde liste les données
// gardées et leur durée (jusqu'à suppression du compte), l'envoi du CV à Anthropic puis son effacement, et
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

  test("confidentialité : données gardées jusqu'à la suppression du compte, CV envoyé à Anthropic puis effacé, statistiques sans cookie", () => {
    render(<Confidentialite />);
    expect(metaConfidentialite.title).toBe("Confidentialité");
    const texte = document.body.textContent ?? "";
    for (const donnee of ["Ton compte", "Ton profil public", "Tes coordonnées", "Tes annonces", "Tes demandes de contact"]) expect(texte).toContain(donnee);
    expect(texte).toMatch(/gardé jusqu’à la suppression de ton compte/);
    expect(texte).toMatch(/envoyé à Anthropic/);
    expect(texte).toMatch(/Trokéo ne l’enregistre jamais/);
    expect(texte).toMatch(/efface de ses serveurs sous 30 jours/);
    expect(screen.getByRole("heading", { level: 2, name: "Statistiques sans cookie" })).toBeDefined();
    expect(texte).toMatch(/sans cookie/);
    expect(texte).toMatch(/cnil\.fr/);
  });

  test("chaque section a son titre (navigation au clavier et lecteurs d'écran)", () => {
    render(<Confidentialite />);
    expect(screen.getAllByRole("heading", { level: 2 }).length).toBeGreaterThanOrEqual(7);
  });
});
