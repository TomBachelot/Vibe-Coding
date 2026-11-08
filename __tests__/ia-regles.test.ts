// @vitest-environment node
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { COMPETENCES_MAX, erreurCompetence, filtrerCompetencesIA, nettoyerCompetence, validerCompetences } from "../src/lib/competences";
import { CV_TAILLE_MAX, MESSAGES_CV, erreurFichierCv, estUnPdf } from "../src/lib/cv";
import { COORDONNEE_RETIREE, contientCoordonnees, masquerCoordonnees } from "../src/lib/publier";
import { creerBase } from "./outils/base";

// Lot D : règles des compétences et du CV, et retrait des coordonnées avant tout envoi à l'IA.

describe("compétences : mêmes règles à l'écran, sur le serveur et dans la base", () => {
  test("une compétence est nettoyée : une ligne, espaces en trop et chevrons retirés, accents réunis", () => {
    expect(nettoyerCompetence("  Montage\n vidéo  ")).toBe("Montage vidéo");
    expect(nettoyerCompetence("<b>Photo</b>")).toBe("b Photo /b");
    expect(nettoyerCompetence("Re\u0301touche")).toBe("R\u00e9touche");
    expect(nettoyerCompetence(42)).toBe("");
  });

  test("refusée : vide, plus de 40 caractères, coordonnées, doublon (majuscules comprises), 11e compétence", () => {
    expect(erreurCompetence("", [])).toMatch(/Écris/);
    expect(erreurCompetence("A".repeat(41), [])).toMatch(/40 caractères au plus/);
    expect(erreurCompetence("Appelle le 06 12 34 56 78", [])).toMatch(/coordonnées/);
    expect(erreurCompetence("sam@mail.fr", [])).toMatch(/coordonnées/);
    expect(erreurCompetence("photo", ["Photo"])).toMatch(/déjà/);
    const dix = Array.from({ length: COMPETENCES_MAX }, (_, i) => `Compétence ${i}`);
    expect(erreurCompetence("Une de plus", dix)).toMatch(/10 compétences au plus/);
    expect(erreurCompetence("Montage vidéo 4K 📷", [])).toBeUndefined();
  });

  test("la liste envoyée par « Valider » est vérifiée entière ; les champs vides sont ignorés", () => {
    expect(validerCompetences(["Photo", " ", "Vidéo"])).toEqual({ valeurs: ["Photo", "Vidéo"] });
    expect(validerCompetences(["Photo", "PHOTO"]).erreur).toMatch(/déjà/);
    expect(validerCompetences(["Photo", "06 12 34 56 78"]).erreur).toMatch(/coordonnées/);
  });

  test("les compétences proposées par l'IA sont filtrées : coordonnées, trop longues, doublons et non-textes écartés, 10 au plus", () => {
    const proposees = ["Photo", "photo", "Mon numéro : 06 12 34 56 78", "x".repeat(41), 12, null, ...Array.from({ length: 12 }, (_, i) => `Logiciel ${i}`)];
    const gardees = filtrerCompetencesIA(proposees);
    expect(gardees).toHaveLength(10);
    expect(gardees[0]).toBe("Photo");
    expect(gardees.some(contientCoordonnees)).toBe(false);
    expect(filtrerCompetencesIA("Photo")).toEqual([]);
    expect(filtrerCompetencesIA(undefined)).toEqual([]);
  });

  describe("même verdict que la base (public.competences_valides)", () => {
    let base: PGlite;
    beforeAll(async () => {
      base = await creerBase();
    }, 60_000);
    afterAll(async () => {
      await base.close();
    });

    test.each([
      [["Photo", "Vidéo"]],
      [["Photo", "photo"]],
      [["A".repeat(40)]],
      [["A".repeat(41)]],
      [["sam@mail.fr"]],
      [["@sam_photo"]],
      [["monsite.fr"]],
      [["06 12 34 56 78"]],
      [["Montage 4K 📷", "Anglais courant"]],
      [Array.from({ length: 11 }, (_, i) => `C${i}`)],
    ])("%j", async (liste) => {
      const appli = !validerCompetences(liste).erreur;
      const { rows } = await base.query<{ ok: boolean }>("select public.competences_valides($1::text[]) as ok", [liste]);
      expect(rows[0].ok).toBe(appli);
    });
  });
});

describe("CV : un PDF de 4 Mo au plus, vraiment un PDF", () => {
  test("refusé : aucun fichier, fichier vide, plus de 4 Mo, autre format", () => {
    expect(erreurFichierCv(null)).toBe(MESSAGES_CV.absent);
    expect(erreurFichierCv({ size: 0, type: "application/pdf", name: "cv.pdf" })).toBe(MESSAGES_CV.absent);
    expect(erreurFichierCv({ size: CV_TAILLE_MAX + 1, type: "application/pdf", name: "cv.pdf" })).toBe(MESSAGES_CV.trop);
    expect(erreurFichierCv({ size: 1000, type: "image/jpeg", name: "cv.jpg" })).toBe(MESSAGES_CV.format);
    expect(erreurFichierCv({ size: CV_TAILLE_MAX, type: "application/pdf", name: "cv.pdf" })).toBeUndefined();
  });

  test("le serveur lit le début du fichier : un JPEG renommé en .pdf est refusé", () => {
    expect(estUnPdf(new TextEncoder().encode("%PDF-1.7\n%âãÏÓ\n1 0 obj"))).toBe(true);
    expect(estUnPdf(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]))).toBe(false);
    expect(estUnPdf(new Uint8Array())).toBe(false);
  });
});

describe("jamais de coordonnées vers l'IA : retirées avant l'envoi", () => {
  test.each([
    "Contacte-moi au 06 12 34 56 78 après les cours",
    "Mon numéro : +33 6 12 34 56 78.",
    "Écris-moi à sam.test@mail-esd.com",
    "Insta : @sam_photo, ou https://instagram.com/sam_photo",
    "Mon portfolio : sam-photo.fr/galerie et www.sam.com",
    "Appelle le 0612345678 ou le 07.12.34.56.78",
  ])("« %s »", (texte) => {
    const masque = masquerCoordonnees(texte);
    expect(contientCoordonnees(masque)).toBe(false);
    expect(masque).toContain(COORDONNEE_RETIREE);
  });

  test("un texte sans coordonnées part tel quel (les 3 phrases de test de la fiche)", () => {
    for (const texte of ["Je fais des photos de soirées, j'ai un reflex", "je cherche une coloc près du campus", "Montage vidéo 4K le 12/12, 2 h de rush"]) {
      expect(masquerCoordonnees(texte)).toBe(texte);
    }
  });
});
