// @vitest-environment node
import { afterEach, describe, expect, test, vi } from "vitest";

// Lecture du PDF qui ne finit jamais (fichier piégé, serveur surchargé) : l'IA du CV s'arrête à 20 secondes.
vi.mock("unpdf", () => ({ getDocumentProxy: () => new Promise(() => {}), extractText: () => new Promise(() => {}) }));

afterEach(() => {
  vi.useRealTimers();
});

describe("IA du CV : 20 secondes au plus", () => {
  test("au-delà de 20 s : « délai » (message clair et saisie à la main), jamais une attente sans fin", async () => {
    vi.useFakeTimers();
    const { analyserCv, DELAI_IA_MS } = await import("../src/lib/ia/cv");
    expect(DELAI_IA_MS).toBe(20_000);
    const analyse = analyserCv(new TextEncoder().encode("%PDF-1.7"));
    await vi.advanceTimersByTimeAsync(19_999);
    let fini = false;
    void analyse.then(() => (fini = true));
    await Promise.resolve();
    expect(fini).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    expect(await analyse).toEqual({ ok: false, erreur: "delai" });
  });
});
