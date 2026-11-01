import { describe, expect, test } from "vitest";
import { cheminSuite, validerConnexion } from "../src/lib/connexion";

describe("connexion : règles de saisie", () => {
  test("email nettoyé (espaces, majuscules) et mot de passe gardé tel quel", () => {
    const { valeurs, valide } = validerConnexion({ email: "  Lea@Mail-ESD.com ", motDePasse: " Trokeo-2026! " });
    expect(valide).toBe(true);
    expect(valeurs).toEqual({ email: "lea@mail-esd.com", motDePasse: " Trokeo-2026! " });
  });

  test("champs vides : un message sous chaque champ", () => {
    const { erreurs, valide } = validerConnexion({ email: "", motDePasse: "" });
    expect(valide).toBe(false);
    expect(erreurs.email).toBe("Indique ton email.");
    expect(erreurs.motDePasse).toBe("Indique ton mot de passe.");
  });

  test("email sans arobase : refusé avant tout appel", () => {
    expect(validerConnexion({ email: "lea", motDePasse: "x" }).erreurs.email).toContain("@");
  });

  test("à la connexion, les règles du mot de passe ne sont pas rappelées (elles ne serviraient qu'à deviner)", () => {
    expect(validerConnexion({ email: "lea@mail-esd.com", motDePasse: "a" }).valide).toBe(true);
  });

  test("valeurs absentes ou d'un autre type : traitées comme vides", () => {
    expect(validerConnexion({ email: null, motDePasse: undefined }).valide).toBe(false);
  });
});

describe("connexion : retour à la page d'origine, jamais vers un autre site", () => {
  test.each([
    ["/annonces", "/annonces"],
    ["/annonces/3f2b8c1e-0a4d-4c5e-9b7a-1d2e3f4a5b6c?onglet=demande", "/annonces/3f2b8c1e-0a4d-4c5e-9b7a-1d2e3f4a5b6c?onglet=demande"],
    ["/", "/"],
  ])("%s est gardée", (entree, attendu) => {
    expect(cheminSuite(entree)).toBe(attendu);
  });

  test.each([
    "https://exemple-pirate.com",
    "//exemple-pirate.com",
    "/\\exemple-pirate.com",
    "\\\\exemple-pirate.com",
    "javascript:alert(1)",
    "annonces",
    "",
    "/connexion",
    "/connexion?suite=/annonces",
    "/inscription",
    "/auth/deconnexion",
  ])("%s ramène à l'accueil", (entree) => {
    expect(cheminSuite(entree)).toBe("/");
  });

  test("valeur absente, d'un autre type ou trop longue : accueil", () => {
    expect(cheminSuite(undefined)).toBe("/");
    expect(cheminSuite(["/annonces"])).toBe("/");
    expect(cheminSuite("/" + "a".repeat(600))).toBe("/");
  });
});
