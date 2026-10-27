// @vitest-environment node
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const racine = join(__dirname, "..");

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiers(chemin) : [chemin];
  });
}

const code = [...fichiers(join(racine, "src")), ...fichiers(join(racine, "supabase"))].map((f) => ({ f, texte: readFileSync(f, "utf8") }));

describe("aucune clé secrète dans le code", () => {
  test("le code n'utilise jamais les clés secrètes de Supabase ni l'accès direct à la base", () => {
    const interdits = /SERVICE_ROLE|SUPABASE_SECRET_KEY|SUPABASE_JWT_SECRET|POSTGRES_(URL|PASSWORD|PRISMA)|service_role/;
    expect(code.filter(({ texte }) => interdits.test(texte)).map(({ f }) => f)).toEqual([]);
  });

  test("aucune valeur de clé écrite en dur (Anthropic, Supabase secrète ou ancienne, Brevo)", () => {
    const valeurs = /sk-ant-|sb_secret_|eyJhbGciOiJIUzI1NiIs|xkeysib-/;
    expect(code.filter(({ texte }) => valeurs.test(texte)).map(({ f }) => f)).toEqual([]);
  });

  test("Supabase est appelé avec l'adresse du projet et la clé publique, protégée par la RLS", () => {
    const client = readFileSync(join(racine, "src/lib/supabase/serveur.ts"), "utf8");
    expect(client).toContain("NEXT_PUBLIC_SUPABASE_URL");
    expect(client).toContain("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  });
});
