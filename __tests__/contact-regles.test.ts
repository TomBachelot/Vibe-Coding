import { describe, expect, test } from "vitest";
import { validerTelephone } from "../src/lib/telephone";
import { MESSAGE_MAX, validerMessage } from "../src/lib/demande";

describe("téléphone (C1) : mobile français, 06 ou 07, ou +33", () => {
  test.each([
    ["06 12 34 56 78", "0612345678"],
    ["07.12.34.56.78", "0712345678"],
    ["06-12-34-56-78", "0612345678"],
    ["+33 6 12 34 56 78", "+33612345678"],
    ["+33 (0)7 12 34 56 78", "+33712345678"],
    ["0033 6 12 34 56 78", "+33612345678"],
  ])("accepte « %s » (enregistré %s)", (saisi, enregistre) => {
    expect(validerTelephone(saisi)).toEqual({ valeur: enregistre });
  });

  test("vide : pas de téléphone (facultatif)", () => {
    expect(validerTelephone("   ")).toEqual({ valeur: null });
  });

  test.each(["12345", "01 23 45 67 89", "06 12 34 56", "+44 7 12 34 56 78", "06 12 34 56 78 90", "zéro six"])("refuse « %s »", (saisi) => {
    expect(validerTelephone(saisi)).toEqual({ valeur: null, erreur: "Indique un mobile en 06 ou 07 (10 chiffres), ou en +33." });
  });
});

describe("message d'une demande de contact (C2)", () => {
  test("500 caractères au plus, sans espaces au bord", () => {
    expect(MESSAGE_MAX).toBe(500);
    expect(validerMessage("  Bonjour Sam !  ")).toEqual({ valeur: "Bonjour Sam !" });
    expect(validerMessage("M".repeat(500)).erreur).toBeUndefined();
    expect(validerMessage("M".repeat(501)).erreur).toBe("Ton message doit faire 500 caractères au plus (501 pour l’instant).");
  });

  test("vide : refusé", () => {
    expect(validerMessage("   ").erreur).toBe("Écris un petit mot pour te présenter.");
  });

  test("aucune coordonnée dans le message : elles passent par l'accord", () => {
    expect(validerMessage("Appelle-moi au 06 12 34 56 78").erreur).toBe("Pas de coordonnées dans le message : elles s’échangent automatiquement après l’accord.");
  });
});
