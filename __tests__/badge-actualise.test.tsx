import { describe, expect, test, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// C6 : le badge de l'en-tête s'éteint dès qu'une page a marqué un élément comme vu (demande, invitation, message
// reçu), sans attendre la page suivante. Trouvé pendant les répétitions de la démo en ligne (13/12).
const rafraichir = vi.fn();
vi.mock("next/cache", () => ({ refresh: () => rafraichir() }));

const lire = (f: string) => readFileSync(join(__dirname, "..", f), "utf8");

beforeEach(() => rafraichir.mockClear());

describe("actualisation du badge", () => {
  test("ActualiserBadge demande une seule actualisation à l'affichage", async () => {
    const { default: ActualiserBadge } = await import("../src/components/ActualiserBadge");
    const { rerender } = render(<ActualiserBadge />);
    rerender(<ActualiserBadge />);
    await vi.waitFor(() => expect(rafraichir).toHaveBeenCalledTimes(1));
  });

  test("hors d'une action serveur, l'actualisation ne casse rien", async () => {
    rafraichir.mockImplementationOnce(() => {
      throw new Error("refresh can only be called from within a Server Action");
    });
    const { actualiserBadge } = await import("../src/app/badge");
    await expect(actualiserBadge()).resolves.toBeUndefined();
  });

  test("posée seulement quand quelque chose vient d'être vu", () => {
    const demande = lire("src/app/demandes/[id]/page.tsx");
    expect(demande).toMatch(/const vientDEtreVu = d\.nouvelle \|\| Boolean\(messages\?\.some\(\(m\) => m\.expediteur !== session\.id && !m\.lu\)\)/);
    expect(demande).toMatch(/\{vientDEtreVu \? <ActualiserBadge \/> : null\}/);
    expect(lire("src/app/annonces/[id]/FicheAnnonce.tsx")).toMatch(/\{invite === "nouvelle" \? <ActualiserBadge \/> : null\}/);
    expect(lire("src/app/annonces/[id]/lire.ts")).toMatch(/if \(data\.vue\) return "vue";[\s\S]*return "nouvelle";/);
    expect(lire("src/app/demandes/[id]/Conversation.tsx")).toMatch(/lus\?\.some\(\(m\) => m\.expediteur !== moi && !m\.lu\)\) void actualiserBadge\(\)/);
  });
});
