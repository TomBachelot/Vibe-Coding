// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// Actions serveur du lot D : l'ordre des vérifications (fichier, compte, limite du jour, puis IA), la limite
// qui empêche l'appel, et l'enregistrement des compétences. Supabase et l'IA sont simulés ; la RLS et les
// limites elles-mêmes sont prouvées par migration-competences-ia.test.ts.
const create = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@anthropic-ai/sdk", () => {
  class APIConnectionTimeoutError extends Error {}
  class APIUserAbortError extends Error {}
  class Anthropic {
    messages = { create: (...args: unknown[]) => create(...args) };
  }
  return { default: Anthropic, APIConnectionTimeoutError, APIUserAbortError };
});

const MOI = "8f6c2a3e-1b4d-4c5e-9f00-112233445566";
const getClaims = vi.fn();
const rpc = vi.fn();
const selectApresUpdate = vi.fn();
const eq = vi.fn(() => ({ select: selectApresUpdate }));
const update = vi.fn(() => ({ eq }));
const from = vi.fn(() => ({ update }));
vi.mock("../src/lib/supabase/serveur", () => ({ creerClientServeur: async () => ({ auth: { getClaims }, rpc, from }) }));
const redirect = vi.fn((chemin: string) => {
  throw Object.assign(new Error("NEXT_REDIRECT"), { chemin });
});
vi.mock("next/navigation", () => ({ redirect: (chemin: string) => redirect(chemin) }));

import { analyserMonCv, enregistrerCompetences } from "../src/app/profil/competences/actions";
import { redigerAvecIA } from "../src/app/annonces/publier/actions";
import { MESSAGES_CV, MESSAGES_CV_IA } from "../src/lib/cv";
import { MESSAGES_REDACTION } from "../src/lib/redaction";

const fichierPdf = (contenu = "%PDF-1.7 CV de test", nom = "cv.pdf", type = "application/pdf") => new File([contenu], nom, { type });
const avecCv = (fichier: File | null) => {
  const f = new FormData();
  if (fichier) f.set("cv", fichier);
  return f;
};
// La base répond à consommer_ia (oui / non) puis à reste_ia
const base = ({ accord = true, reste = 4 } = {}) =>
  rpc.mockImplementation(async (fonction: string) => (fonction === "consommer_ia" ? { data: accord, error: null } : { data: reste, error: null }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
  getClaims.mockResolvedValue({ data: { claims: { sub: MOI } }, error: null });
  base();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("analyse du CV (D2, D3)", () => {
  test("sans fichier, fichier de plus de 4 Mo ou autre format : refusé avant tout appel", async () => {
    expect(await analyserMonCv({ statut: "repos" }, avecCv(null))).toEqual({ statut: "erreur", message: MESSAGES_CV.absent });
    expect(await analyserMonCv({ statut: "repos" }, avecCv(fichierPdf("x".repeat(4 * 1024 * 1024 + 1))))).toEqual({ statut: "erreur", message: MESSAGES_CV.trop });
    expect(await analyserMonCv({ statut: "repos" }, avecCv(fichierPdf("x", "cv.docx", "application/msword")))).toEqual({ statut: "erreur", message: MESSAGES_CV.format });
    expect(rpc).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  test("une image renommée en .pdf est refusée : ni compteur, ni IA", async () => {
    const faux = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46])], "cv.pdf", { type: "application/pdf" });
    expect(await analyserMonCv({ statut: "repos" }, avecCv(faux))).toEqual({ statut: "erreur", message: MESSAGES_CV.format });
    expect(rpc).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  test("sans clé IA : message clair, rien n'est compté", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(await analyserMonCv({ statut: "repos" }, avecCv(fichierPdf()))).toEqual({ statut: "erreur", message: MESSAGES_CV_IA.indisponible });
    expect(rpc).not.toHaveBeenCalled();
  });

  test("session expirée : rien n'est compté ni envoyé", async () => {
    getClaims.mockResolvedValue({ data: null, error: null });
    expect(await analyserMonCv({ statut: "repos" }, avecCv(fichierPdf()))).toEqual({ statut: "erreur", message: MESSAGES_CV_IA.connexion });
    expect(rpc).not.toHaveBeenCalled();
  });

  test("au-delà de 5 analyses dans la journée : message clair, et l'IA n'est pas appelée", async () => {
    base({ accord: false });
    expect(await analyserMonCv({ statut: "repos" }, avecCv(fichierPdf()))).toEqual({ statut: "erreur", message: MESSAGES_CV_IA.limite, reste: 0 });
    expect(rpc).toHaveBeenCalledWith("consommer_ia", { quoi: "cv" });
    expect(create).not.toHaveBeenCalled();
  });

  test("CV analysé : les compétences proposées reviennent pour la relecture (rien n'est enregistré)", async () => {
    create.mockResolvedValueOnce({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ competences: ["Photo", "Vidéo"] }) }] });
    expect(await analyserMonCv({ statut: "repos" }, avecCv(fichierPdf()))).toEqual({ statut: "propose", competences: ["Photo", "Vidéo"], reste: 4 });
    expect(from).not.toHaveBeenCalled();
  });

  test("IA en panne ou CV presque vide : message clair et saisie à la main", async () => {
    create.mockRejectedValueOnce(new Error("panne"));
    expect(await analyserMonCv({ statut: "repos" }, avecCv(fichierPdf()))).toMatchObject({ statut: "erreur", message: MESSAGES_CV_IA.panne });
    create.mockResolvedValueOnce({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ competences: [] }) }] });
    expect(await analyserMonCv({ statut: "repos" }, avecCv(fichierPdf()))).toMatchObject({ statut: "erreur", message: MESSAGES_CV_IA.vide });
  });
});

describe("enregistrer ses compétences (D1)", () => {
  const liste = (competences: string[], suite?: string) => {
    const f = new FormData();
    for (const c of competences) f.append("competence", c);
    if (suite) f.set("suite", suite);
    return f;
  };

  test("une compétence hors des règles : message, et rien n'est envoyé à la base", async () => {
    expect((await enregistrerCompetences({ statut: "saisie" }, liste(["Photo", "06 12 34 56 78"]))).erreur).toMatch(/coordonnées/);
    expect(from).not.toHaveBeenCalled();
  });

  test("seul le profil du compte connecté est modifié, puis retour au profil", async () => {
    selectApresUpdate.mockResolvedValueOnce({ data: [{ id: MOI }], error: null });
    await expect(enregistrerCompetences({ statut: "saisie" }, liste([" Photo ", "Vidéo"]))).rejects.toThrow("NEXT_REDIRECT");
    expect(from).toHaveBeenCalledWith("profils");
    expect(update).toHaveBeenCalledWith({ competences: ["Photo", "Vidéo"] });
    expect(eq).toHaveBeenCalledWith("id", MOI);
    expect(redirect).toHaveBeenCalledWith("/profil?competences=ok");
  });

  test("après l'activation, « Valider » mène à l'accueil ; jamais vers un autre site", async () => {
    selectApresUpdate.mockResolvedValue({ data: [{ id: MOI }], error: null });
    await expect(enregistrerCompetences({ statut: "saisie" }, liste(["Photo"], "/accueil"))).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenLastCalledWith("/accueil");
    await expect(enregistrerCompetences({ statut: "saisie" }, liste(["Photo"], "https://pirate.example/"))).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenLastCalledWith("/");
  });

  test("refus de la base ou réseau coupé : message, jamais de page blanche", async () => {
    selectApresUpdate.mockResolvedValueOnce({ data: null, error: { code: "23514", message: "competences_valides" } });
    expect((await enregistrerCompetences({ statut: "saisie" }, liste(["Photo"]))).erreur).toMatch(/règles/);
    selectApresUpdate.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect((await enregistrerCompetences({ statut: "saisie" }, liste(["Photo"]))).erreur).toBe(MESSAGES_CV_IA.reseau);
  });
});

describe("IA de rédaction (D4, D5)", () => {
  test("les coordonnées sont retirées AVANT l'envoi : rien ne part vers l'IA avec « 06 12 34 56 78 »", async () => {
    create.mockResolvedValueOnce({
      stop_reason: "end_turn",
      content: [{ type: "text", text: JSON.stringify({ type: "propose", categorie: "video", titre: "Montage de tes vidéos", description: "Je monte tes vidéos de soirée ou d’asso, rapidement." }) }],
    });
    const r = await redigerAvecIA("Je monte des vidéos, appelle-moi au 06 12 34 56 78 ou sam@mail-esd.com");
    expect(r).toMatchObject({ ok: true, incomplet: false, valeurs: { type: "propose", categorie: "video" }, reste: 4 });
    const envoye = JSON.stringify(create.mock.calls[0][0].messages);
    expect(envoye).not.toMatch(/06 12|mail-esd|@/);
    expect(envoye).toContain("[coordonnée retirée]");
  });

  test("texte trop court ou trop long, sans clé, sans session : message, et ni compteur ni IA", async () => {
    expect(await redigerAvecIA("coloc")).toEqual({ ok: false, message: MESSAGES_REDACTION.court });
    expect(await redigerAvecIA("a".repeat(1001))).toEqual({ ok: false, message: MESSAGES_REDACTION.long });
    expect(await redigerAvecIA(42)).toEqual({ ok: false, message: MESSAGES_REDACTION.court });
    getClaims.mockResolvedValueOnce({ data: null, error: null });
    expect(await redigerAvecIA("je cherche une coloc près du campus")).toEqual({ ok: false, message: MESSAGES_REDACTION.connexion });
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(await redigerAvecIA("je cherche une coloc près du campus")).toEqual({ ok: false, message: MESSAGES_REDACTION.indisponible });
    expect(rpc).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  test("au-delà de 20 rédactions dans la journée : message clair, et l'IA n'est pas appelée", async () => {
    base({ accord: false });
    expect(await redigerAvecIA("je cherche une coloc près du campus")).toEqual({ ok: false, message: MESSAGES_REDACTION.limite, reste: 0 });
    expect(rpc).toHaveBeenCalledWith("consommer_ia", { quoi: "redaction" });
    expect(create).not.toHaveBeenCalled();
  });

  test("IA en panne : message clair, l'étudiant remplit son annonce lui-même", async () => {
    create.mockRejectedValueOnce(new Error("panne"));
    expect(await redigerAvecIA("je cherche une coloc près du campus")).toMatchObject({ ok: false, message: MESSAGES_REDACTION.panne });
  });
});
