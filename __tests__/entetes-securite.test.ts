// @vitest-environment node
import { describe, expect, test } from "vitest";
import config from "../next.config";

// Faille F-04 (lot E) : le site ne disait pas au navigateur de refuser d'être affiché dans un cadre d'un autre site
// (clickjacking : un faux site pourrait faire cliquer « Accepter » ou « Supprimer mon compte » à son insu), ni de
// deviner le type des fichiers, ni de taire l'adresse de la page aux autres sites.
describe("en-têtes de sécurité sur toutes les pages", () => {
  test("cadres interdits, type des fichiers respecté, adresse non transmise, capteurs coupés", async () => {
    const regles = await config.headers!();
    const pourTout = regles.find((r) => r.source === "/:chemin*");
    expect(pourTout).toBeDefined();
    const entetes = Object.fromEntries(pourTout!.headers.map((h) => [h.key.toLowerCase(), h.value]));
    expect(entetes["x-frame-options"]).toBe("DENY");
    expect(entetes["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(entetes["content-security-policy"]).toContain("object-src 'none'");
    expect(entetes["content-security-policy"]).toContain("base-uri 'self'");
    expect(entetes["content-security-policy"]).toContain("form-action 'self'");
    expect(entetes["x-content-type-options"]).toBe("nosniff");
    expect(entetes["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(entetes["permissions-policy"]).toContain("geolocation=()");
  });
});
