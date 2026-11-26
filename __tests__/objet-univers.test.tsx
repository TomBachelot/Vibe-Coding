import { readFileSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { cleanup, render } from "@testing-library/react";
import ObjetUnivers from "../src/components/ObjetUnivers";
import { CATEGORIES } from "../src/lib/annonces";

// Objets 3D des univers (26/11) : nacrés la nuit, rouge laqué le jour (contraste des éléments graphiques sur fond
// blanc) ; décoratifs ; la liste des annonces ne déborde jamais de l'écran du téléphone.
afterEach(cleanup);

describe("objet 3D d'un univers", () => {
  test("deux images, une par thème, décoratives et masquées aux lecteurs d'écran", () => {
    const { container } = render(<ObjetUnivers univers="photo" taille="56px" className="ligne-annonce-objet" />);
    const images = [...container.querySelectorAll("img")];
    expect(images).toHaveLength(2);
    const [nuit, jour] = images;
    expect(nuit.className).toContain("objet-nuit");
    expect(jour.className).toContain("objet-jour");
    expect(decodeURIComponent(nuit.getAttribute("src") ?? "")).toContain("/univers/photo.webp");
    expect(decodeURIComponent(jour.getAttribute("src") ?? "")).toContain("/univers/jour/photo.webp");
    for (const img of images) {
      expect(img.getAttribute("alt")).toBe("");
      expect(img.getAttribute("aria-hidden")).toBe("true");
    }
  });

  test("chaque univers a son image de jour", () => {
    for (const c of CATEGORIES) expect(() => readFileSync(`public/univers/jour/${c.id}.webp`)).not.toThrow();
  });

  test("la charte n'affiche que l'objet du thème, et la liste tient dans l'écran du téléphone", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toMatch(/:root\[data-theme="clair"\] \.objet-jour \{\s*display: block;/);
    expect(css).toMatch(/:root\[data-theme="clair"\] \.objet-nuit \{\s*display: none;/);
    expect(css).toMatch(/@media \(max-width: 63\.99rem\) \{\s*\.deux-volets \{\s*grid-template-columns: minmax\(0, 1fr\);/);
  });
});
