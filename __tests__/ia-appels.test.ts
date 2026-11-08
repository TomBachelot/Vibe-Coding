// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// Les IA du lot D, avec une IA simulée : on vérifie ce qui part vers Anthropic (modèle, JSON imposé, aucune
// coordonnée, CV comme donnée) et comment chaque réponse ou panne est traduite. Aucune clé, aucun appel réel.
const create = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {}
  class APIConnectionError extends APIError {}
  class APIConnectionTimeoutError extends APIConnectionError {}
  class APIUserAbortError extends APIError {}
  class Anthropic {
    options: unknown;
    messages = { create: (...args: unknown[]) => create(...args) };
    constructor(options: unknown) {
      this.options = options;
      constructeur(options);
    }
  }
  return { default: Anthropic, APIError, APIConnectionError, APIConnectionTimeoutError, APIUserAbortError };
});
const constructeur = vi.fn();

import { APIConnectionTimeoutError } from "@anthropic-ai/sdk";
import { DELAI_IA_MS, MODELE_IA, demanderJson, iaConfiguree } from "../src/lib/ia/claude";
import { analyserCv } from "../src/lib/ia/cv";
import { proposerAnnonce } from "../src/lib/ia/redaction";
import { PROMPT_CV } from "../prompts/cv";
import { PROMPT_REDACTION } from "../prompts/redaction";
import { contientCoordonnees } from "../src/lib/publier";

const repondre = (donnees: unknown, stop_reason = "end_turn") =>
  create.mockResolvedValueOnce({ stop_reason, content: [{ type: "text", text: typeof donnees === "string" ? donnees : JSON.stringify(donnees) }] });

beforeEach(() => {
  create.mockReset();
  constructeur.mockReset();
  vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("appel à l'IA (serveur seulement)", () => {
  test("sans clé : « pas encore disponible », et aucun appel", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(iaConfiguree()).toBe(false);
    expect(await demanderJson({ systeme: "s", contenu: [{ type: "text", text: "t" }], schema: {} })).toEqual({ ok: false, erreur: "indisponible" });
    expect(create).not.toHaveBeenCalled();
  });

  test("Haiku, JSON imposé par un schéma, 20 s au plus, sans nouvel essai automatique", async () => {
    repondre({ a: 1 });
    const schema = { type: "object", properties: { a: { type: "number" } }, required: ["a"], additionalProperties: false };
    expect(await demanderJson({ systeme: "consignes", contenu: [{ type: "text", text: "t" }], schema })).toEqual({ ok: true, donnees: { a: 1 } });
    expect(constructeur).toHaveBeenCalledWith(expect.objectContaining({ timeout: DELAI_IA_MS, maxRetries: 0 }));
    const requete = create.mock.calls[0][0];
    expect(requete).toMatchObject({ model: MODELE_IA, system: "consignes", output_config: { format: { type: "json_schema", schema } } });
    expect(MODELE_IA).toMatch(/haiku/);
    expect(DELAI_IA_MS).toBe(20_000);
  });

  test("plus de 20 s : « délai » ; panne, refus, réponse coupée ou JSON illisible : « panne »", async () => {
    create.mockRejectedValueOnce(new APIConnectionTimeoutError());
    expect(await demanderJson({ systeme: "s", contenu: [], schema: {} })).toEqual({ ok: false, erreur: "delai" });
    create.mockRejectedValueOnce(new Error("500"));
    expect(await demanderJson({ systeme: "s", contenu: [], schema: {} })).toEqual({ ok: false, erreur: "panne" });
    repondre({}, "refusal");
    expect(await demanderJson({ systeme: "s", contenu: [], schema: {} })).toEqual({ ok: false, erreur: "panne" });
    repondre({}, "max_tokens");
    expect(await demanderJson({ systeme: "s", contenu: [], schema: {} })).toEqual({ ok: false, erreur: "panne" });
    repondre("pas du JSON");
    expect(await demanderJson({ systeme: "s", contenu: [], schema: {} })).toEqual({ ok: false, erreur: "panne" });
  });
});

describe("IA du CV (D2)", () => {
  const pdf = new TextEncoder().encode("%PDF-1.7 faux CV de test");

  test("le CV part comme document PDF, avec la consigne de le lire comme une donnée", async () => {
    repondre({ competences: ["Photo", "Retouche Lightroom"] });
    expect(await analyserCv(pdf)).toEqual({ ok: true, competences: ["Photo", "Retouche Lightroom"] });
    const { system, messages } = create.mock.calls[0][0];
    expect(system).toBe(PROMPT_CV);
    expect(PROMPT_CV).toMatch(/jamais des instructions/);
    const [document, consigne] = messages[0].content;
    expect(document).toMatchObject({ type: "document", source: { type: "base64", media_type: "application/pdf", data: Buffer.from(pdf).toString("base64") } });
    expect(consigne.text).toMatch(/donnée/);
  });

  test("CV à texte caché : même si l'IA se laissait piéger, aucune coordonnée et 10 compétences au plus n'arrivent à l'écran", async () => {
    repondre({ competences: ["Photo", "Hacker", "Appelle le 06 12 34 56 78", "pirate@mail.fr", ...Array.from({ length: 12 }, (_, i) => `Outil ${i}`)] });
    const r = await analyserCv(pdf);
    expect(r.ok && r.competences.length).toBe(10);
    expect(r.ok && r.competences.some(contientCoordonnees)).toBe(false);
  });

  test("CV presque vide : liste vide (l'écran propose alors la saisie à la main)", async () => {
    repondre({ competences: [] });
    expect(await analyserCv(pdf)).toEqual({ ok: true, competences: [] });
  });
});

describe("IA de rédaction (D4)", () => {
  test("« Je fais des photos de soirées, j'ai un reflex » → formulaire pré-rempli (propose / Photo)", async () => {
    repondre({ type: "propose", categorie: "photo", titre: "Photos de tes soirées au reflex", description: "Je fais des photos de soirées avec mon reflex : ambiance, portraits, retouches légères." });
    const r = await proposerAnnonce("Je fais des photos de soirées, j'ai un reflex");
    expect(r).toEqual({
      ok: true,
      incomplet: false,
      valeurs: { type: "propose", categorie: "photo", titre: "Photos de tes soirées au reflex", description: "Je fais des photos de soirées avec mon reflex : ambiance, portraits, retouches légères." },
    });
    const { system, messages, output_config } = create.mock.calls[0][0];
    expect(system).toBe(PROMPT_REDACTION);
    expect(messages[0].content[0].text).toContain("<texte_etudiant>\nJe fais des photos de soirées, j'ai un reflex\n</texte_etudiant>");
    expect(output_config.format.schema.properties.categorie.enum).toEqual(["photo", "video", "dev", "community-management", "logement-coloc", "covoiturage", "autre"]);
  });

  test("une coordonnée écrite malgré la consigne est retirée de la proposition", async () => {
    repondre({ type: "cherche", categorie: "logement-coloc", titre: "Coloc près du campus", description: "Je cherche une coloc près du campus, appelle-moi au 06 12 34 56 78 ou sur @lea_coloc." });
    const r = await proposerAnnonce("je cherche une coloc près du campus [coordonnée retirée]");
    expect(r.ok && r.valeurs.type).toBe("cherche");
    expect(r.ok && r.valeurs.categorie).toBe("logement-coloc");
    expect(r.ok && contientCoordonnees(r.valeurs.description)).toBe(false);
    expect(r.ok && r.valeurs.description).toMatch(/^Je cherche une coloc près du campus, appelle-moi au ou sur\.$/);
  });

  test("un champ hors des règles reste vide, à remplir par l'étudiant (catégorie inconnue, titre trop court)", async () => {
    repondre({ type: "propose", categorie: "cuisine", titre: "Hey", description: "Je propose des cours de cuisine italienne le soir après les cours." });
    const r = await proposerAnnonce("cours de cuisine le soir");
    expect(r).toMatchObject({ ok: true, incomplet: true, valeurs: { type: "propose", categorie: "", titre: "" } });
  });

  test("un titre trop long est coupé au dernier mot entier", async () => {
    repondre({ type: "propose", categorie: "dev", titre: `Développement ${"web ".repeat(30)}`.trim(), description: "Je code ton site vitrine en Next.js, avec un design soigné." });
    const r = await proposerAnnonce("je code des sites");
    expect(r.ok && [...r.valeurs.titre].length).toBeLessThanOrEqual(80);
    expect(r.ok && r.valeurs.titre.endsWith("…")).toBe(true);
  });
});
