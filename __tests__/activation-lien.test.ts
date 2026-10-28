import { describe, expect, test } from "vitest";
import { lireLien } from "../src/lib/activation";

// Lien de l'email : /auth/confirmer?token_hash=…&type=email. Le jeton n'est accepté que s'il a la bonne forme ;
// sinon la page propose de renvoyer l'email, sans jamais appeler Supabase.
const jeton = "a3f1c9e07b2d48e6a1f0c3b5d7e9f2a4c6e8b0d2f4a6c8e0b2d4f6a8";

describe("lien d'activation", () => {
  test("un lien complet donne le jeton", () => {
    expect(lireLien({ token_hash: jeton, type: "email" })).toBe(jeton);
  });

  test.each([
    ["sans jeton", { type: "email" }],
    ["sans type", { token_hash: jeton }],
    ["avec un autre type", { token_hash: jeton, type: "recovery" }],
    ["jeton trop court", { token_hash: "abc", type: "email" }],
    ["jeton avec des caractères interdits", { token_hash: `${jeton}<script>`, type: "email" }],
    ["jeton en double", { token_hash: [jeton, jeton], type: "email" }],
    ["jeton immense", { token_hash: "a".repeat(300), type: "email" }],
  ])("%s : lien incomplet", (_cas, params) => {
    expect(lireLien(params)).toBeNull();
  });
});
