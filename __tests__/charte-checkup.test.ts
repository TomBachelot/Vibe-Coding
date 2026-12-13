import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Check-up des pages restantes (H4, 13/12) : les règles demandées pour toutes les pages (épuré, pas de dégradés après
// le haut de page, objets 3D par ObjetUnivers et sans ombre CSS, aucun survol sous 768 px).
const racine = join(__dirname, "..");
const charte = readFileSync(join(racine, "src/app/globals.css"), "utf8");
const lire = (f: string) => readFileSync(join(racine, f), "utf8");

// Toutes les règles CSS (hors @keyframes) dont le sélecteur vise une classe donnée
function regles(classe: string): string[] {
  const motif = new RegExp(`([^{}]*\\.${classe}(?![\\w-])[^{}]*)\\{([^{}]*)\\}`, "g");
  return [...charte.matchAll(motif)].map((m) => `${m[1].trim()} { ${m[2].trim()} }`);
}

describe("Publier, à plat", () => {
  test.each(["carte-type", "tuile-univers", "carte-univers"])("%s : aucun dégradé ni ombre portée", (classe) => {
    for (const r of regles(classe)) {
      expect(r, r).not.toMatch(/gradient\(/);
      expect(r, r).not.toMatch(/box-shadow:\s*0 \d/);
    }
  });

  test("les étapes et l'aperçu montrent l'objet 3D de l'univers (ObjetUnivers), plus d'icône plate ni de 3D à part", () => {
    for (const f of ["src/app/annonces/publier/ParcoursPublier.tsx", "src/app/annonces/publier/FormulairePublier.tsx", "src/components/CarteUnivers.tsx"]) {
      const code = lire(f);
      expect(code, f).toMatch(/ObjetUnivers/);
      expect(code, f).not.toMatch(/IconeCategorie|Objets3D/);
    }
    expect(lire("src/app/annonces/publier/ParcoursPublier.tsx")).not.toMatch(/emoji/);
  });
});

describe("Mes demandes, une demande, Mon profil", () => {
  test("l'objet 3D de l'univers, sans carré en dégradé", () => {
    for (const f of ["src/app/demandes/page.tsx", "src/app/demandes/[id]/page.tsx", "src/app/profil/page.tsx"]) {
      const code = lire(f);
      expect(code, f).toMatch(/<ObjetUnivers/);
      expect(code, f).not.toMatch(/vignette-ronde|IconeCategorie/);
    }
    expect(charte).not.toMatch(/\.vignette-ronde/);
  });
});

describe("conversation", () => {
  test("les bulles des messages ont leur propre classe (la .bulle de l'accueil est en position absolue)", () => {
    expect(lire("src/app/demandes/[id]/Conversation.tsx")).toMatch(/className="message-bulle"/);
    expect(regles("message-bulle").length).toBeGreaterThan(0);
  });
});

describe("survol", () => {
  test("les survols ajoutés par le check-up n'existent qu'à partir de 768 px, avec une souris", () => {
    const bloc = charte.slice(charte.indexOf("@media (hover: hover) and (min-width: 48rem) {\n    .carte-type:hover,"));
    expect(bloc.length).toBeGreaterThan(0);
    expect(charte).not.toMatch(/\n  \.(carte-type|tuile-univers):hover/);
  });
});
