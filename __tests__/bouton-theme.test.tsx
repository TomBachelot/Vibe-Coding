import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import BoutonTheme from "../src/components/BoutonTheme";

// La règle de la charte qui ne garde que le nom et l'icône du thème affiché, appliquée dans jsdom
beforeAll(() => {
  const charte = readFileSync(join(__dirname, "../src/app/globals.css"), "utf8");
  const regle = charte.match(/:root\[data-theme="clair"\] \.si-sombre,\s*:root:not\(\[data-theme="clair"\]\) \.si-clair\s*\{[^}]*\}/)?.[0];
  if (!regle) throw new Error("La règle du bouton soleil/lune manque dans la charte");
  const style = document.createElement("style");
  style.textContent = regle;
  document.head.append(style);
});

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});
afterEach(cleanup);

describe("bouton soleil/lune", () => {
  test("en thème sombre, il propose de « Passer en thème clair »", () => {
    document.documentElement.dataset.theme = "sombre";
    render(<BoutonTheme />);
    expect(screen.getByRole("button", { name: "Passer en thème clair" })).toBeDefined();
  });

  test("en thème clair, il propose de « Passer en thème sombre »", () => {
    document.documentElement.dataset.theme = "clair";
    render(<BoutonTheme />);
    expect(screen.getByRole("button", { name: "Passer en thème sombre" })).toBeDefined();
  });

  test("avant que le thème soit posé (sans JavaScript), la page est sombre et le bouton le dit", () => {
    render(<BoutonTheme />);
    expect(screen.getByRole("button", { name: "Passer en thème clair" })).toBeDefined();
  });

  test("un clic passe en clair et le mémorise ; un second revient au sombre", () => {
    document.documentElement.dataset.theme = "sombre";
    render(<BoutonTheme />);
    fireEvent.click(screen.getByRole("button", { name: "Passer en thème clair" }));
    expect(document.documentElement.dataset.theme).toBe("clair");
    expect(localStorage.getItem("trokeo-theme")).toBe("clair");
    fireEvent.click(screen.getByRole("button", { name: "Passer en thème sombre" }));
    expect(document.documentElement.dataset.theme).toBe("sombre");
    expect(localStorage.getItem("trokeo-theme")).toBe("sombre");
  });

  test("c'est un vrai bouton rond de 44 px, aux icônes décoratives", () => {
    render(<BoutonTheme />);
    const bouton = screen.getByRole("button", { name: "Passer en thème clair" });
    expect(bouton.getAttribute("type")).toBe("button");
    expect(bouton.classList.contains("btn-rond")).toBe(true);
    const icones = bouton.querySelectorAll("svg");
    expect(icones).toHaveLength(2);
    for (const icone of icones) expect(icone.getAttribute("aria-hidden")).toBe("true");
  });
});
