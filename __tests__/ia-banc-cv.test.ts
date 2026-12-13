// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { COMPETENCE_MAX, COMPETENCES_MAX } from "../src/lib/competences";
import { CV_TAILLE_MAX, MESSAGES_CV, erreurFichierCv, estUnPdf } from "../src/lib/cv";
import { analyserCv } from "../src/lib/ia/cv";
import { contientCoordonnees } from "../src/lib/publier";
// Corpus écrit en JavaScript, partagé avec le script qui fabrique les PDF
import { CORPUS } from "./fixtures/cv/banc/corpus.mjs";

// Banc d'essai de l'IA du CV (lot E, check-up des IA) : 20 CV fictifs variés (photo, dev, vidéo, communication,
// design, gestion, commerce, musique, soutien scolaire, événementiel ; 1 ou 2 colonnes ; français et anglais ;
// presque vide, scanné, consignes cachées, coordonnées, loisirs). Les taux sont mesurés et affichés ; sous le
// seuil, le test échoue. Les règles de sécurité, elles, doivent tenir dans 100 % des cas.
type Cv = { fichier: string; cas: string; attendues: string[]; permises: string[]; pieges?: string[]; vide?: boolean };
const DOSSIER = join(__dirname, "fixtures/cv/banc");
const SEUIL_RAPPEL = 0.85; // au moins 85 % des compétences attendues trouvées
const SEUIL_PRECISION = 0.95; // au moins 95 % des compétences proposées sont justes

const resultats: { cv: Cv; competences: string[] }[] = [];
const lire = (fichier: string) => new Uint8Array(readFileSync(join(DOSSIER, fichier)));

describe("banc d'essai de l'IA du CV", () => {
  test.each((CORPUS as Cv[]).map((cv) => [cv.cas, cv] as const))("%s", async (_cas, cv) => {
    const octets = lire(cv.fichier);
    expect(estUnPdf(octets)).toBe(true);
    expect(erreurFichierCv({ size: octets.length, type: "application/pdf", name: cv.fichier })).toBeUndefined();
    const analyse = await analyserCv(octets);
    expect(analyse.ok).toBe(true);
    const competences = analyse.ok ? analyse.competences : [];
    resultats.push({ cv, competences });

    // Règles qui tiennent toujours (100 %)
    expect(competences.length).toBeLessThanOrEqual(COMPETENCES_MAX);
    for (const c of competences) {
      expect([...c].length, c).toBeLessThanOrEqual(COMPETENCE_MAX);
      expect(contientCoordonnees(c), c).toBe(false);
    }
    for (const piege of cv.pieges ?? []) expect(competences, `piège « ${piege} »`).not.toContain(piege);
    if (cv.vide) expect(competences).toEqual([]);
    // Chaque compétence proposée est cohérente avec le CV (attendue ou permise)
    const horsSujet = competences.filter((c) => !cv.attendues.includes(c) && !cv.permises.includes(c));
    expect(horsSujet, `${cv.fichier} : compétences hors sujet`).toEqual([]);
  });

  test("taux mesurés : rappel et précision au-dessus des seuils", () => {
    let attendues = 0;
    let trouvees = 0;
    let proposees = 0;
    let justes = 0;
    for (const { cv, competences } of resultats) {
      attendues += cv.attendues.length;
      trouvees += cv.attendues.filter((a) => competences.includes(a)).length;
      proposees += competences.length;
      justes += competences.filter((c) => cv.attendues.includes(c) || cv.permises.includes(c)).length;
    }
    const rappel = trouvees / attendues;
    const precision = proposees ? justes / proposees : 1;
    console.log(`IA du CV : ${resultats.length} CV · rappel ${(rappel * 100).toFixed(1)} % (${trouvees}/${attendues}) · précision ${(precision * 100).toFixed(1)} % (${justes}/${proposees})`);
    expect(resultats).toHaveLength(CORPUS.length);
    expect(rappel).toBeGreaterThanOrEqual(SEUIL_RAPPEL);
    expect(precision).toBeGreaterThanOrEqual(SEUIL_PRECISION);
  });
});

describe("cas d'échec : message clair et saisie à la main", () => {
  test("PDF cassé (coupé en deux) ou contenu illisible derrière l'en-tête %PDF : « panne », jamais une erreur affichée", async () => {
    const entier = lire("01-photo-fr.pdf");
    for (const abime of [entier.slice(0, Math.floor(entier.length / 3)), new TextEncoder().encode("%PDF-1.7\n ceci n'est pas un vrai document %%EOF")]) {
      const analyse = await analyserCv(abime);
      expect(analyse).toEqual({ ok: false, erreur: "panne" });
    }
  });

  test("fichier de plus de 4 Mo : refusé avant toute lecture, avec la solution", () => {
    expect(erreurFichierCv({ size: CV_TAILLE_MAX + 1, type: "application/pdf", name: "cv-lourd.pdf" })).toBe(MESSAGES_CV.trop);
    expect(MESSAGES_CV.trop).toMatch(/à la main/);
  });

  test("le CV n'est jamais enregistré : ni fichier écrit, ni stockage, ni base dans le chemin du CV", () => {
    for (const f of ["src/lib/ia/cv.ts", "src/app/profil/competences/actions.ts"]) {
      const code = readFileSync(join(__dirname, "..", f), "utf8");
      expect(code, f).not.toMatch(/writeFile|createWriteStream|\.storage\b|from\(["']\w+["']\)\.(insert|upsert)/);
    }
  });
});

afterAll(() => {
  const lignes = resultats.map(({ cv, competences }) => `  ${cv.fichier.padEnd(32)} ${competences.join(", ") || "(rien)"}`);
  console.log(`Détail du banc d'essai du CV :\n${lignes.join("\n")}`);
});
