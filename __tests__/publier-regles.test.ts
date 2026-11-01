// @vitest-environment node
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, commeCompte, comptesDeTest, creerBase, type ComptesDeTest } from "./outils/base";
import { contientCoordonnees, longueur, MESSAGE_COORDONNEES, validerAnnonce } from "../src/lib/publier";

// B2 : les règles du formulaire « Publier une annonce », les mêmes à l'écran, sur le serveur et dans la base (B1)
const BON = {
  type: "propose",
  categorie: "photo",
  titre: "Photos de vos soirées",
  description: "Je fais des photos de soirées avec mon reflex, retouches comprises.",
};

describe("règles du formulaire", () => {
  test("une annonce correcte est valide, nettoyée (espaces au bord, espaces en trop dans le titre)", () => {
    const r = validerAnnonce({ ...BON, titre: "  Photos   de vos\tsoirées  ", description: "\n  Je fais des photos de soirées avec mon reflex.  \n" });
    expect(r.valide).toBe(true);
    expect(r.valeurs).toEqual({ ...BON, description: "Je fais des photos de soirées avec mon reflex." });
  });

  test("champs absents ou d'un autre type : une erreur sous chacun, jamais de plantage", () => {
    const r = validerAnnonce({ type: null, categorie: undefined, titre: 42, description: ["x"] });
    expect(r.valide).toBe(false);
    expect(r.erreurs).toEqual({
      type: "Choisis « Je propose » ou « Je cherche ».",
      categorie: "Choisis une catégorie.",
      titre: "Donne un titre à ton annonce.",
      description: "Décris ton annonce.",
    });
  });

  test.each([
    ["un type hors liste", { type: "vend" }, "type", "Choisis « Je propose » ou « Je cherche »."],
    ["une catégorie hors liste", { categorie: "musique" }, "categorie", "Choisis une catégorie."],
    ["une catégorie écrite comme son libellé", { categorie: "Photo" }, "categorie", "Choisis une catégorie."],
    ["un titre de 4 caractères", { titre: "Abcd" }, "titre", "Ton titre doit faire 5 caractères au moins (4 pour l’instant)."],
    ["un titre de 81 caractères", { titre: "A".repeat(81) }, "titre", "Ton titre doit faire 80 caractères au plus (81 pour l’instant)."],
    ["un titre fait d'espaces", { titre: "      " }, "titre", "Donne un titre à ton annonce."],
    ["une description de 19 caractères", { description: "D".repeat(19) }, "description", "Ta description doit faire 20 caractères au moins (19 pour l’instant)."],
    ["une description de 1 001 caractères", { description: "D".repeat(1001) }, "description", "Ta description doit faire 1 000 caractères au plus (1 001 pour l’instant)."],
    ["un numéro dans la description", { description: "Appelle-moi au 06 12 34 56 78 ce soir." }, "description", MESSAGE_COORDONNEES],
    ["un email dans le titre", { titre: "Écris à sam@mail-esd.com" }, "titre", MESSAGE_COORDONNEES],
  ])("refuse %s, avec un message en français sous le champ", (_cas, changement, champ, message) => {
    const r = validerAnnonce({ ...BON, ...changement });
    expect(r.valide).toBe(false);
    expect(r.erreurs).toEqual({ [champ]: message });
  });

  test("le message des coordonnées dit pourquoi", () => {
    expect(MESSAGE_COORDONNEES).toBe("Pas de coordonnées dans l’annonce (email, numéro, lien, @pseudo) : elles ne sont partagées qu’après ton accord.");
  });

  test("compte en caractères : un accent ou un emoji compte pour un, quelle que soit son écriture", () => {
    expect(longueur("été")).toBe(3);
    expect(longueur("📸")).toBe(1);
    // « é » tapé en deux morceaux (e + accent) devient un seul caractère avant d'être compté (Unicode NFC)
    const decompose = "été";
    expect(validerAnnonce({ ...BON, titre: `${decompose} 2026` }).valeurs.titre).toBe("été 2026");
    expect(validerAnnonce({ ...BON, titre: "é".repeat(80) }).valide).toBe(true);
    expect(validerAnnonce({ ...BON, titre: "é".repeat(80) }).valide).toBe(true);
  });

  test("le titre tient sur une ligne ; la description garde ses retours à la ligne ; les caractères de contrôle sont retirés", () => {
    const r = validerAnnonce({ ...BON, titre: "Photos\nde soirées", description: "Ligne 1 des photos de soirées\r\nLigne 2\u0007 avec retouches" });
    expect(r.valeurs.titre).toBe("Photos de soirées");
    expect(r.valeurs.description).toBe("Ligne 1 des photos de soirées\nLigne 2 avec retouches");
  });

  test("le code et les emojis sont gardés tels quels (ils s'affichent en texte)", () => {
    const r = validerAnnonce({ ...BON, titre: "<script>alert(1)</script>", description: "📸 Shooting d'été à l'École, « déjà » prêt ! 👩🏽‍💻" });
    expect(r.valide).toBe(true);
    expect(r.valeurs.titre).toBe("<script>alert(1)</script>");
  });
});

// Les phrases d'essai : coordonnées à refuser et textes ordinaires à laisser passer (les mêmes qu'en B1)
const COORDONNEES = [
  "06 12 34 56 78",
  "0612345678",
  "06.12.34.56.78",
  "06-12-34-56-78",
  "+33 6 12 34 56 78",
  "+33 (0)6 12 34 56 78",
  "+33612345678",
  "0033 6 12 34 56 78",
  "sam@mail-esd.com",
  "sam.photo@gmail.com",
  "@sam.photo",
  "@sam_photo",
  "https://monsite.fr",
  "http://portfolio.example",
  "HTTPS://MONSITE.FR",
  "www.portfolio.com",
  "instagram.com/sam",
  "INSTAGRAM.COM/sam",
  "linktr.ee/sam",
  "wa.me/33612345678",
  "monsite.fr",
  "sam.dev/portfolio",
];
const ORDINAIRES = [
  "Gala du 12/11/2026 à 20 h, salle B204.",
  "Budget 1 500 €, 3 h de shooting, 2 retouches.",
  "Rendez-vous @ la cafèt à 12 h 30.",
  "Logement/coloc près du campus : 450 €/mois.",
  "Site en Node.js et React, promo 2026-2027.",
  "Du 12.11.2026 - 13.11.2026, horaires : 9 h à 18 h.",
  "Week-end du 1er au 3 : départ 18 h, retour dimanche.",
  "J'ai fini les photos.Merci à tous !",
  "Montage vidéo, sous-titres, 4K.",
  "<script>alert(1)</script>",
];

describe("détection des coordonnées", () => {
  test.each(COORDONNEES)("repère « %s »", (c) => {
    expect(contientCoordonnees(`Pour me joindre : ${c} ou sur place.`)).toBe(true);
  });

  test.each(ORDINAIRES)("laisse passer « %s »", (t) => {
    expect(contientCoordonnees(t)).toBe(false);
  });
});

// Les mêmes phrases passent par l'appli et par la base de test : même verdict à chaque fois. La base reste la
// protection qui compte ; l'appli prévient avant l'envoi, avec un message clair.
describe("l'appli et la base disent la même chose", () => {
  let base: PGlite;
  let comptes: ComptesDeTest;

  beforeAll(async () => {
    base = await creerBase();
    comptes = await comptesDeTest(base);
  }, 60_000);

  afterAll(async () => {
    await base.close();
  });

  test("détection des coordonnées : même verdict pour chaque phrase d'essai", async () => {
    await commeAdministrateur(base);
    for (const t of [...COORDONNEES.map((c) => `Pour me joindre : ${c} ou sur place.`), ...ORDINAIRES]) {
      const { rows } = await base.query<{ c: boolean }>("select public.contient_coordonnees($1) as c", [t]);
      expect(rows[0].c, t).toBe(contientCoordonnees(t));
    }
  });

  // Ce que l'appli accepte, la base l'accepte ; ce qu'elle refuse, la base le refuse aussi
  const CAS: [string, Record<string, string>][] = [
    ["une annonce correcte", {}],
    ["un titre de 5 caractères", { titre: "Abcde" }],
    ["un titre de 80 caractères accentués", { titre: "é".repeat(80) }],
    ["un titre de 80 lettres décomposées (e + accent)", { titre: "é".repeat(80) }],
    ["un titre de 81 caractères", { titre: "A".repeat(81) }],
    ["un titre de 4 caractères", { titre: "Abcd" }],
    ["une description de 20 caractères", { description: "D".repeat(20) }],
    ["une description de 1 000 caractères", { description: "D".repeat(1000) }],
    ["une description de 1 001 caractères", { description: "D".repeat(1001) }],
    ["une description gonflée d'espaces", { description: "Court" + " ".repeat(30) }],
    ["un titre avec retour à la ligne et espaces", { titre: "  Photos\nde soirées  " }],
    ["une description avec un caractère de contrôle", { description: "Je fais des photos\u0007 de soirées avec un reflex." }],
    ["une description avec retours à la ligne Windows", { description: "Ligne 1 des photos\r\nLigne 2 des soirées" }],
    ["une catégorie hors liste", { categorie: "musique" }],
    ["un type hors liste", { type: "vend" }],
    ["un numéro", { description: "Appelle-moi au 06 12 34 56 78 ce soir." }],
    ["un lien", { titre: "Portfolio linktr.ee/sam" }],
    ["du code", { titre: "<script>alert(1)</script>" }],
    ["des emojis", { titre: "📸 Shooting d'été 👩🏽‍💻" }],
  ];

  test.each(CAS)("%s : l'appli et la base sont d'accord", async (_cas, changement) => {
    const { valide, valeurs } = validerAnnonce({ ...BON, ...changement });
    await commeCompte(base, comptes.sam);
    await base.exec("begin");
    let accepte = true;
    try {
      await base.query("insert into public.annonces (type, categorie, titre, description) values ($1, $2, $3, $4)", [valeurs.type, valeurs.categorie, valeurs.titre, valeurs.description]);
    } catch {
      accepte = false;
    }
    await base.exec("rollback");
    expect(accepte).toBe(valide);
  });
});
