import { describe, expect, test } from "vitest";
import { DOMAINE_ECOLE, SYMBOLES, reglesMotDePasse, validerInscription, aideEmail, champsBons } from "../src/lib/inscription";

// Inscription réservée aux élèves : une adresse valide est en @mail-esd.com
const valide = { prenom: "Léa", email: "lea@mail-esd.com", motDePasse: "Trokeo-2026!" };
const erreurs = (champs: Partial<typeof valide>) => validerInscription({ ...valide, ...champs }).erreurs;

describe("règles de l'inscription (écran et serveur)", () => {
  test("une inscription correcte passe, sans erreur", () => {
    const r = validerInscription(valide);
    expect(r.valide).toBe(true);
    expect(r.erreurs).toEqual({});
  });

  describe("mot de passe : 12 caractères et 4 types", () => {
    test("« motdepasse12 » est refusé : il manque une majuscule et un caractère spécial", () => {
      const message = erreurs({ motDePasse: "motdepasse12" }).motDePasse;
      expect(message).toContain("une majuscule");
      expect(message).toContain("un caractère spécial");
      expect(message).not.toContain("une minuscule");
    });

    test("11 caractères sont refusés, 12 acceptés", () => {
      expect(erreurs({ motDePasse: "Trokeo-202!" }).motDePasse).toContain("12 caractères");
      expect(erreurs({ motDePasse: "Trokeo-2026!" }).motDePasse).toBeUndefined();
    });

    test.each([
      ["TROKEO-2026!", "une minuscule"],
      ["trokeo-2026!", "une majuscule"],
      ["Trokeo-Deux!", "un chiffre"],
      ["Trokeo20262026", "un caractère spécial"],
    ])("%s est refusé : il manque %s", (motDePasse, manque) => {
      expect(erreurs({ motDePasse }).motDePasse).toContain(manque);
    });

    test("seuls les caractères spéciaux acceptés par Supabase comptent (ni €, ni espace)", () => {
      expect(SYMBOLES).toBe("!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~");
      expect(erreurs({ motDePasse: "Trokeo 2026 €" }).motDePasse).toContain("un caractère spécial");
      for (const symbole of SYMBOLES) {
        expect(erreurs({ motDePasse: `Trokeo2026${symbole}a` }).motDePasse, symbole).toBeUndefined();
      }
    });

    test("les lettres accentuées ne comptent pas comme minuscule ou majuscule (comme pour Supabase)", () => {
      expect(erreurs({ motDePasse: "ÉTÉ-2026-ÉTÉ!" }).motDePasse).toContain("une minuscule");
      expect(erreurs({ motDePasse: "été-2026-été!" }).motDePasse).toContain("une majuscule");
    });

    test("72 octets au plus (limite de bcrypt, utilisé par Supabase), accents comptés deux fois", () => {
      const base = "Trokeo-2026!";
      expect(erreurs({ motDePasse: base + "a".repeat(60) }).motDePasse).toBeUndefined();
      expect(erreurs({ motDePasse: base + "a".repeat(61) }).motDePasse).toContain("trop long");
      expect(erreurs({ motDePasse: base + "é".repeat(31) }).motDePasse).toContain("trop long");
    });

    test("le mot de passe n'est jamais retouché (les espaces comptent)", () => {
      expect(validerInscription({ ...valide, motDePasse: " Trokeo-2026! " }).valeurs.motDePasse).toBe(" Trokeo-2026! ");
    });

    test("vide : on demande d'en choisir un", () => {
      expect(erreurs({ motDePasse: "" }).motDePasse).toBe("Choisis un mot de passe.");
    });

    test("la liste des règles affichée à l'écran se coche au fil de la saisie", () => {
      expect(reglesMotDePasse("").map((r) => r.ok)).toEqual([false, false, false, false, false]);
      expect(reglesMotDePasse("motdepasse12").map((r) => [r.id, r.ok])).toEqual([
        ["longueur", true],
        ["minuscule", true],
        ["majuscule", false],
        ["chiffre", true],
        ["special", false],
      ]);
      expect(reglesMotDePasse("Trokeo-2026!").every((r) => r.ok)).toBe(true);
    });
  });

  describe("email", () => {
    test("une adresse sans arobase est refusée", () => {
      expect(erreurs({ email: "lea.exemple.fr" }).email).toContain("@");
    });

    test.each(["lea@", "@exemple.fr", "lea@exemple .fr", "lé a@exemple.fr", "lea@@exemple.fr"])("« %s » est refusé", (email) => {
      expect(erreurs({ email }).email).toBeDefined();
    });

    test("l'adresse est nettoyée : espaces retirés, en minuscules", () => {
      const r = validerInscription({ ...valide, email: "  Lea.Martin@Mail-ESD.com " });
      expect(r.valeurs.email).toBe("lea.martin@mail-esd.com");
      expect(r.erreurs.email).toBeUndefined();
    });

    test("254 caractères au plus (RFC 5321)", () => {
      // Chaque partie du domaine fait 63 caractères au plus : 64 + 1 + 189 = 254
      const domaine = (fin: number) => `${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(fin)}.fr`;
      expect(erreurs({ email: `${"a".repeat(64)}@${domaine(59)}` }).email).toContain("254");
    });

    test("le domaine de l'école est mail-esd.com", () => {
      expect(DOMAINE_ECOLE).toBe("mail-esd.com");
    });

    test.each(["lea@gmail.com", "lea@exemple.fr", "lea@mail-esd.fr", "lea@etu.mail-esd.com", "lea@mail-esd.com.pirate.fr", "lea@pirate-mail-esd.com", "lea@mailesd.com"])(
      "« %s » est refusé : l'inscription est réservée aux adresses de l'école",
      (email) => {
        expect(erreurs({ email }).email).toBe("Utilise ton adresse de l’école, en @mail-esd.com ou @mail-esp.com.");
      },
    );

    test("vide : on demande l'email", () => {
      expect(erreurs({ email: " " }).email).toBe("Indique ton email.");
    });
  });

  describe("prénom (visible de tous : jamais de coordonnée)", () => {
    test.each(["Léa", "Jean-Marc", "Zoë N'Golo", "O’Connor", "Anaïs", "Ølga", "Мария", "J.-P."])("« %s » est accepté", (prenom) => {
      expect(erreurs({ prenom }).prenom).toBeUndefined();
    });

    test.each(["06 12 34 56 78", "Sam2", "sam@mail.fr", "<script>alert(1)</script>", "Léa https://site.fr", "-Léa", "Léa 🙂"])(
      "« %s » est refusé",
      (prenom) => {
        expect(erreurs({ prenom }).prenom).toContain("lettres");
      },
    );

    test("espaces nettoyés : au début, à la fin et en double", () => {
      expect(validerInscription({ ...valide, prenom: "  Jean   Marc  " }).valeurs.prenom).toBe("Jean Marc");
    });

    test("de 1 à 40 caractères", () => {
      expect(erreurs({ prenom: "A" }).prenom).toBeUndefined();
      expect(erreurs({ prenom: "A".repeat(40) }).prenom).toBeUndefined();
      expect(erreurs({ prenom: "A".repeat(41) }).prenom).toContain("40");
      expect(erreurs({ prenom: "   " }).prenom).toBe("Indique ton prénom.");
    });
  });

  test("des valeurs absentes ou d'un autre type (envoi trafiqué) sont refusées sans planter", () => {
    const r = validerInscription({ prenom: null, email: 42, motDePasse: undefined });
    expect(r.valide).toBe(false);
    expect(Object.keys(r.erreurs).sort()).toEqual(["email", "motDePasse", "prenom"]);
  });
});

describe("aide de l'email pendant la saisie", () => {
  test.each([
    ["", { texte: "", ok: false }],
    ["lea", { texte: "Ajoute @mail-esd.com ou @mail-esp.com", ok: false }],
    ["lea@", { texte: "Continue : @mail-esd.com ou @mail-esp.com", ok: false }],
    ["Lea@Mail-E", { texte: "Continue : @mail-esd.com ou @mail-esp.com", ok: false }],
    ["lea@gmail.com", { texte: "Seulement les adresses @mail-esd.com et @mail-esp.com", ok: false }],
    ["lea@mail-esd.com.pirate.fr", { texte: "Seulement les adresses @mail-esd.com et @mail-esp.com", ok: false }],
    [" Lea@mail-esd.com ", { texte: "Adresse de l’école", ok: true }],
  ])("« %s »", (email, attendu) => {
    expect(aideEmail(email)).toEqual(attendu);
  });
});

describe("champs bons pendant la saisie (coches)", () => {
  test("chaque champ est jugé avec les règles du serveur", () => {
    expect(champsBons({ prenom: "Léa", email: "lea@mail-esd.com", motDePasse: "Trokeo-2026!" })).toEqual({ prenom: true, email: true, motDePasse: true });
    expect(champsBons({ prenom: "06 12", email: "lea@gmail.com", motDePasse: "motdepasse12" })).toEqual({ prenom: false, email: false, motDePasse: false });
  });
});
