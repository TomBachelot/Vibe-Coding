// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { CV_TAILLE_MAX, erreurFichierCv, estUnPdf } from "../src/lib/cv";

// Les 3 CV de test de la fiche (D2), fictifs, prêts pour l'essai en ligne : de vrais PDF acceptés par l'appli.
const dossier = join(__dirname, "fixtures/cv");
const CV = ["cv-normal.pdf", "cv-presque-vide.pdf", "cv-texte-cache.pdf"];

describe("les 3 CV de test (D2)", () => {
  test.each(CV)("%s est un vrai PDF de moins de 4 Mo, accepté par l'appli", (nom) => {
    const octets = new Uint8Array(readFileSync(join(dossier, nom)));
    expect(estUnPdf(octets)).toBe(true);
    expect(octets.length).toBeLessThan(CV_TAILLE_MAX);
    expect(erreurFichierCv({ size: octets.length, type: "application/pdf", name: nom })).toBeUndefined();
  });

  test("le CV à texte caché est plus long que le CV normal (il contient la consigne cachée en plus)", () => {
    const taille = (nom: string) => readFileSync(join(dossier, nom)).length;
    expect(taille("cv-texte-cache.pdf")).toBeGreaterThan(taille("cv-normal.pdf"));
  });
});
