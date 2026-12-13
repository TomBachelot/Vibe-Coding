import { describe, expect, test, vi } from "vitest";
import { annoncesExemple } from "../src/lib/exemples";

// I1 : quelles annonces affichées sont des exemples (étiquette « Exemple » sur leurs demandes simulées)
function client(reponse: () => Promise<{ data: { id: string }[] | null; error: unknown }>) {
  const eq = vi.fn(reponse);
  const dans = vi.fn(() => ({ eq }));
  const select = vi.fn(() => ({ in: dans }));
  return { from: vi.fn(() => ({ select })), dans, eq };
}

describe("annonces d'exemple", () => {
  test("une seule lecture, sans doublon, filtrée sur « exemple »", async () => {
    const c = client(async () => ({ data: [{ id: "b" }], error: null }));
    const r = await annoncesExemple(c, ["a", "b", "a"]);
    expect(c.dans).toHaveBeenCalledWith("id", ["a", "b"]);
    expect(c.eq).toHaveBeenCalledWith("exemple", true);
    expect([...r]).toEqual(["b"]);
  });

  test("rien à lire : aucun appel ; panne ou erreur : aucun exemple, jamais d'exception", async () => {
    const vide = client(async () => ({ data: [], error: null }));
    expect((await annoncesExemple(vide, [])).size).toBe(0);
    expect(vide.from).not.toHaveBeenCalled();
    expect((await annoncesExemple(client(async () => ({ data: null, error: { message: "x" } })), ["a"])).size).toBe(0);
    expect((await annoncesExemple(client(async () => Promise.reject(new Error("fetch failed"))), ["a"])).size).toBe(0);
  });
});
