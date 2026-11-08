import { afterEach, describe, expect, test } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import Bientot from "../src/components/Bientot";

afterEach(cleanup);

// Toutes les pages provisoires ont leur vrai contenu depuis le 08/11 (D6 : mentions légales, confidentialité).
// Le modèle « Bientôt » reste prêt pour une prochaine page provisoire.
describe("modèle de page « Bientôt »", () => {
  test("affiche son titre, annonce la suite et ramène à l'accueil", () => {
    const { container } = render(<Bientot titre="Modération" />);
    expect(screen.getByRole("heading", { level: 1, name: "Modération" })).toBeDefined();
    expect(screen.getByText("Cette page arrive bientôt.")).toBeDefined();
    expect(screen.getByRole("link", { name: "Retour à l’accueil" }).getAttribute("href")).toBe("/");
    expect(container.querySelectorAll(".btn-citron")).toHaveLength(1);
  });
});
