import { beforeEach, describe, expect, test, vi } from "vitest";

// Supabase est simulé : on vérifie ce que les actions lui envoient et comment elles traduisent ses réponses
const verifyOtp = vi.fn();
const resend = vi.fn();
vi.mock("../src/lib/supabase/serveur", () => ({ creerClientServeur: async () => ({ auth: { verifyOtp, resend } }) }));

import { activerCompte, renvoyerEmail } from "../src/app/auth/confirmer/actions";
import { MESSAGE_RENVOI } from "../src/lib/activation";

const jeton = "a3f1c9e07b2d48e6a1f0c3b5d7e9f2a4c6e8b0d2f4a6c8e0b2d4f6a8";
const formulaire = (champs: Record<string, string>) => {
  const f = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) f.set(nom, valeur);
  return f;
};
const erreurSupabase = (code: string, status = 403) => Object.assign(new Error(code), { name: "AuthApiError", code, status, __isAuthError: true });
const coupure = () => Object.assign(new Error("Failed to fetch"), { name: "AuthRetryableFetchError", status: 0, __isAuthError: true });

beforeEach(() => {
  verifyOtp.mockReset();
  resend.mockReset();
  verifyOtp.mockResolvedValue({ data: { user: { id: "u1" }, session: {} }, error: null });
  resend.mockResolvedValue({ data: {}, error: null });
});

describe("activer le compte (clic sur « Activer mon compte »)", () => {
  test("le jeton du lien est vérifié par Supabase, et le compte est activé", async () => {
    const etat = await activerCompte({ statut: "attente" }, formulaire({ token_hash: jeton }));
    expect(verifyOtp).toHaveBeenCalledWith({ type: "email", token_hash: jeton });
    expect(etat).toEqual({ statut: "active" });
  });

  test("un jeton mal formé n'est jamais envoyé à Supabase", async () => {
    const etat = await activerCompte({ statut: "attente" }, formulaire({ token_hash: "x' or 1=1" }));
    expect(verifyOtp).not.toHaveBeenCalled();
    expect(etat).toEqual({ statut: "expire" });
  });

  test.each(["otp_expired", "validation_failed", "bad_jwt"])("lien expiré ou déjà utilisé (%s) : on propose un nouvel email", async (code) => {
    verifyOtp.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase(code) });
    expect(await activerCompte({ statut: "attente" }, formulaire({ token_hash: jeton }))).toEqual({ statut: "expire" });
  });

  test("réseau coupé (erreur renvoyée ou levée) : message clair, le bouton reste là", async () => {
    verifyOtp.mockResolvedValue({ data: { user: null, session: null }, error: coupure() });
    const etat = await activerCompte({ statut: "attente" }, formulaire({ token_hash: jeton }));
    expect(etat.statut === "attente" && etat.message).toContain("réessaie");
    verifyOtp.mockRejectedValue(new TypeError("fetch failed"));
    const etat2 = await activerCompte({ statut: "attente" }, formulaire({ token_hash: jeton }));
    expect(etat2.statut === "attente" && etat2.message).toContain("réessaie");
  });

  test("erreur inattendue de Supabase : message clair, le bouton reste là", async () => {
    verifyOtp.mockResolvedValue({ data: { user: null, session: null }, error: erreurSupabase("unexpected_failure", 500) });
    const etat = await activerCompte({ statut: "attente" }, formulaire({ token_hash: jeton }));
    expect(etat.statut === "attente" && etat.message).toContain("Réessaie");
  });
});

describe("renvoyer l'email d'activation", () => {
  test("une adresse de l'école : nouvel email demandé, réponse toujours la même", async () => {
    const etat = await renvoyerEmail({ statut: "saisie" }, formulaire({ email: "  Lea@Mail-ESD.com " }));
    expect(resend).toHaveBeenCalledWith({ type: "signup", email: "lea@mail-esd.com" });
    expect(etat).toEqual({ statut: "envoye", message: MESSAGE_RENVOI });
  });

  test("adresse inconnue ou déjà active : exactement la même réponse (personne ne peut savoir qui est inscrit)", async () => {
    resend.mockResolvedValue({ data: {}, error: erreurSupabase("user_not_found", 400) });
    expect(await renvoyerEmail({ statut: "saisie" }, formulaire({ email: "lea@mail-esd.com" }))).toEqual({ statut: "envoye", message: MESSAGE_RENVOI });
  });

  test.each([["", "Indique ton email."], ["lea@gmail.com", "Utilise ton adresse de l’école, en @mail-esd.com ou @mail-esp.com."]])(
    "« %s » est refusé avant tout appel à Supabase",
    async (email, erreur) => {
      const etat = await renvoyerEmail({ statut: "saisie" }, formulaire({ email }));
      expect(resend).not.toHaveBeenCalled();
      expect(etat).toMatchObject({ statut: "saisie", erreur });
    },
  );

  test.each(["over_email_send_rate_limit", "over_request_rate_limit"])("trop de demandes (%s) : réessayer plus tard", async (code) => {
    resend.mockResolvedValue({ data: {}, error: erreurSupabase(code, 429) });
    const etat = await renvoyerEmail({ statut: "saisie" }, formulaire({ email: "lea@mail-esd.com" }));
    expect(etat).toMatchObject({ statut: "saisie", email: "lea@mail-esd.com" });
    expect(etat.statut === "saisie" && etat.message).toContain("plus tard");
  });

  test("réseau coupé : message clair, l'adresse saisie reste", async () => {
    resend.mockRejectedValue(new TypeError("fetch failed"));
    const etat = await renvoyerEmail({ statut: "saisie" }, formulaire({ email: "lea@mail-esd.com" }));
    expect(etat).toMatchObject({ statut: "saisie", email: "lea@mail-esd.com" });
    expect(etat.statut === "saisie" && etat.message).toContain("réessaie");
  });
});
