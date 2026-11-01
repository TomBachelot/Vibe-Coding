import { describe, expect, test } from "vitest";
import { erreurNouveauMotDePasse, lireLienRecuperation } from "../src/lib/motdepasse";

const jeton = "a3f1c9e07b2d48e6a1f0c3b5d7e9f2a4c6e8b0d2f4a6c8e0b2d4f6a8";

describe("lien de l'email « mot de passe oublié »", () => {
  test("le jeton n'est lu que s'il est complet et du type « recovery »", () => {
    expect(lireLienRecuperation({ token_hash: jeton, type: "recovery" })).toBe(jeton);
    expect(lireLienRecuperation({ token_hash: jeton, type: "email" })).toBeNull();
    expect(lireLienRecuperation({ token_hash: "x' or 1=1", type: "recovery" })).toBeNull();
    expect(lireLienRecuperation({ type: "recovery" })).toBeNull();
    expect(lireLienRecuperation({ token_hash: [jeton, jeton], type: "recovery" })).toBeNull();
  });
});

describe("nouveau mot de passe : les règles de l'inscription", () => {
  test("12 caractères et 4 types : accepté", () => {
    expect(erreurNouveauMotDePasse("Trokeo-2026!")).toBeUndefined();
  });
  test.each([
    ["", "Choisis un mot de passe."],
    ["motdepasse12", "Il manque : une majuscule, un caractère spécial."],
    ["Court-1!", "Il manque : 12 caractères au moins."],
  ])("« %s » : %s", (mdp, message) => {
    expect(erreurNouveauMotDePasse(mdp)).toBe(message);
  });
  test("plus de 72 octets : refusé (bcrypt ignore la suite)", () => {
    expect(erreurNouveauMotDePasse("Aa1!" + "é".repeat(40))).toContain("trop long");
  });
  test("une valeur d'un autre type est traitée comme vide", () => {
    expect(erreurNouveauMotDePasse(null)).toBe("Choisis un mot de passe.");
  });
});
