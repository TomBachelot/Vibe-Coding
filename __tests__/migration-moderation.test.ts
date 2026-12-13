// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, commeCompte, commeVisiteur, comptesDeTest, creerBase, inscrire, type ComptesDeTest } from "./outils/base";
import { outilsEssais } from "./outils/essais";

// Lot F : signalement (F4), masquage automatique à 3 signalements de comptes différents (F5), modération réservée au
// modérateur, refusée par la base à tout autre compte (F6). Motifs : la liste fermée choisie par Tom (6 motifs).
let base: PGlite;
let c: ComptesDeTest;
let moderateur: string;
let temoins: string[];
const { essayer, lignes, publier } = outilsEssais(() => base);
const MOTIFS = ["spam", "arnaque", "harcelement", "contenu-sexuel", "coordonnees", "autre"];

beforeAll(async () => {
  base = await creerBase();
  c = await comptesDeTest(base);
  await commeAdministrateur(base);
  moderateur = await inscrire(base, "modo.test@mail-esd.com", { prenom: "Modo", campus: "paris" });
  temoins = [];
  for (const prenom of ["Ana", "Bob", "Cyd"]) temoins.push(await inscrire(base, `${prenom.toLowerCase()}.test@mail-esd.com`, { prenom, campus: "paris" }));
  // Le modérateur est désigné par la migration en production (le 1er compte réel) ; ici, à la main
  await base.query("insert into prive.moderateurs (compte) values ($1)", [moderateur]);
}, 60_000);

beforeEach(async () => {
  await commeAdministrateur(base);
  await base.exec("begin");
});

afterEach(async () => {
  await base.exec("rollback");
});

async function signaler(qui: string, annonce: string, motif = "spam") {
  await commeCompte(base, qui);
  return essayer("insert into public.signalements (annonce, motif) values ($1, $2) returning id", [annonce, motif]);
}

const statut = async (annonce: string) => {
  await commeAdministrateur(base);
  return (await lignes("select statut from public.annonces where id = $1", [annonce]))[0]?.statut;
};

describe("F4 : signaler une annonce", () => {
  test("un compte signale une fois, avec un motif de la liste ; chacun des 6 motifs est accepté", async () => {
    for (const motif of MOTIFS) {
      const annonce = await publier(c.sam, { titre: `Annonce ${motif}`, description: `Une annonce de test pour le motif ${motif}.` });
      expect((await signaler(c.lea, annonce, motif)).refuse, motif).toBe(false);
    }
  });

  test("refusé : un motif hors liste, deux fois la même annonce, sa propre annonce, sans compte", async () => {
    const annonce = await publier(c.sam);
    expect((await signaler(c.lea, annonce, "je-n-aime-pas")).refuse).toBe(true);
    expect((await signaler(c.lea, annonce)).refuse).toBe(false);
    expect((await signaler(c.lea, annonce, "arnaque")).refuse).toBe(true);
    expect((await signaler(c.sam, annonce)).refuse).toBe(true);
    await commeVisiteur(base);
    expect((await essayer("insert into public.signalements (annonce, motif) values ($1, 'spam')", [annonce])).refuse).toBe(true);
  });

  test("on ne signale que ce qu'on peut voir : pas une annonce close, ni d'un autre campus", async () => {
    const annonce = await publier(c.sam);
    await commeCompte(base, c.sam);
    await base.query("update public.annonces set statut = 'pourvue' where id = $1", [annonce]);
    expect((await signaler(c.lea, annonce)).refuse).toBe(true);
    await commeAdministrateur(base);
    const lyonnais = await inscrire(base, "lyon.test@mail-esd.com", { prenom: "Lou", campus: "lyon" });
    const ouverte = await publier(c.sam, { titre: "Autre annonce", description: "Une seconde annonce ouverte de Sam à Paris." });
    expect((await signaler(lyonnais, ouverte)).refuse).toBe(true);
  });

  test("personne n'écrit un signalement au nom d'un autre, ni ne le marque traité ; chacun ne lit que les siens", async () => {
    const annonce = await publier(c.sam);
    await commeCompte(base, c.lea);
    expect((await essayer("insert into public.signalements (annonce, motif, auteur) values ($1, 'spam', $2)", [annonce, c.intrus])).refuse).toBe(true);
    expect((await essayer("insert into public.signalements (annonce, motif, traite_le) values ($1, 'spam', now())", [annonce])).refuse).toBe(true);
    await signaler(c.lea, annonce);
    await commeCompte(base, c.intrus);
    expect(await lignes("select * from public.signalements")).toHaveLength(0);
    await commeCompte(base, c.sam);
    expect(await lignes("select * from public.signalements")).toHaveLength(0);
    await commeCompte(base, c.lea);
    expect(await lignes("select motif from public.signalements")).toEqual([{ motif: "spam" }]);
    expect((await essayer("update public.signalements set motif = 'autre'")).refuse).toBe(true);
    expect((await essayer("delete from public.signalements")).refuse).toBe(true);
  });
});

describe("F5 : masquage automatique à 3 signalements de comptes différents", () => {
  test("2 signalements : l'annonce reste ouverte ; au 3e compte différent, elle est masquée", async () => {
    const annonce = await publier(c.sam);
    await signaler(c.lea, annonce);
    await signaler(c.intrus, annonce, "arnaque");
    expect(await statut(annonce)).toBe("ouverte");
    await signaler(temoins[0], annonce, "autre");
    expect(await statut(annonce)).toBe("masquee");
  });

  test("masquée : elle disparaît de la liste des autres ; Sam la voit encore, sans pouvoir la rouvrir ni la modifier", async () => {
    const annonce = await publier(c.sam);
    for (const qui of [c.lea, c.intrus, temoins[0]]) await signaler(qui, annonce);
    await commeCompte(base, c.lea);
    expect(await lignes("select 1 from public.annonces where id = $1", [annonce])).toHaveLength(0);
    await commeVisiteur(base);
    expect(await lignes("select 1 from public.annonces where id = $1", [annonce])).toHaveLength(0);
    await commeCompte(base, c.sam);
    expect(await lignes("select statut from public.annonces where id = $1", [annonce])).toEqual([{ statut: "masquee" }]);
    expect((await essayer("update public.annonces set statut = 'ouverte' where id = $1", [annonce])).lignes).toBe(0);
    expect((await essayer("update public.annonces set titre = 'Je contourne' where id = $1", [annonce])).lignes).toBe(0);
  });

  test("un même compte ne peut pas faire masquer seul une annonce", async () => {
    const annonce = await publier(c.sam);
    await signaler(c.lea, annonce);
    await signaler(c.lea, annonce, "arnaque");
    await signaler(c.lea, annonce, "autre");
    expect(await statut(annonce)).toBe("ouverte");
  });
});

describe("F6 : la modération, réservée au modérateur et refusée par la base aux autres", () => {
  test("seul le modérateur se voit modérateur", async () => {
    for (const [qui, attendu] of [[moderateur, true], [c.sam, false], [c.intrus, false]] as const) {
      await commeCompte(base, qui);
      expect((await lignes("select public.suis_moderateur() as m"))[0].m, qui).toBe(attendu);
    }
  });

  test("le modérateur voit les annonces signalées et masquées, avec le nombre de signalements et les motifs", async () => {
    const annonce = await publier(c.sam);
    for (const [qui, motif] of [[c.lea, "spam"], [c.intrus, "arnaque"], [temoins[0], "spam"]]) await signaler(qui, annonce, motif);
    await commeCompte(base, moderateur);
    const liste = await lignes("select annonce, statut, signalements, motifs, prenom_auteur from public.annonces_signalees()");
    expect(liste).toEqual([{ annonce, statut: "masquee", signalements: 3, motifs: ["arnaque", "spam"], prenom_auteur: "Sam" }]);
  });

  test("tout autre compte (Sam, Léa, Intrus) et tout visiteur sont refusés par la base", async () => {
    const annonce = await publier(c.sam);
    for (const qui of [c.sam, c.lea, c.intrus]) {
      await commeCompte(base, qui);
      expect((await essayer("select * from public.annonces_signalees()")).message, qui).toMatch(/modération/i);
      expect((await essayer("select public.moderer_annonce($1, 'supprimer')", [annonce])).refuse, qui).toBe(true);
    }
    await commeVisiteur(base);
    expect((await essayer("select * from public.annonces_signalees()")).refuse).toBe(true);
    expect(await statut(annonce)).toBe("ouverte");
  });

  test("rétablir : l'annonce revient dans la liste, ses signalements sont traités (il en faudra 3 nouveaux)", async () => {
    const annonce = await publier(c.sam);
    for (const qui of [c.lea, c.intrus, temoins[0]]) await signaler(qui, annonce);
    await commeCompte(base, moderateur);
    await base.query("select public.moderer_annonce($1, 'retablir')", [annonce]);
    expect(await statut(annonce)).toBe("ouverte");
    await commeCompte(base, moderateur);
    expect(await lignes("select * from public.annonces_signalees()")).toHaveLength(0);
    await signaler(temoins[1], annonce);
    await signaler(temoins[2], annonce);
    expect(await statut(annonce)).toBe("ouverte");
  });

  test("masquer à la main, puis supprimer : l'annonce et ses signalements disparaissent", async () => {
    const annonce = await publier(c.sam);
    await signaler(c.lea, annonce, "harcelement");
    await commeCompte(base, moderateur);
    await base.query("select public.moderer_annonce($1, 'masquer')", [annonce]);
    expect(await statut(annonce)).toBe("masquee");
    await commeCompte(base, moderateur);
    await base.query("select public.moderer_annonce($1, 'supprimer')", [annonce]);
    await commeAdministrateur(base);
    expect(await lignes("select 1 from public.annonces where id = $1", [annonce])).toHaveLength(0);
    expect(await lignes("select 1 from public.signalements where annonce = $1", [annonce])).toHaveLength(0);
  });

  test("une décision inconnue est refusée", async () => {
    const annonce = await publier(c.sam);
    await commeCompte(base, moderateur);
    expect((await essayer("select public.moderer_annonce($1, 'bannir')", [annonce])).refuse).toBe(true);
  });

  test("le modérateur a un badge tant qu'une annonce masquée attend sa décision", async () => {
    const annonce = await publier(c.sam);
    await commeCompte(base, moderateur);
    const avant = (await lignes("select public.nombre_notifications() as n"))[0].n as number;
    for (const qui of [c.lea, c.intrus, temoins[0]]) await signaler(qui, annonce);
    await commeCompte(base, moderateur);
    expect((await lignes("select public.nombre_notifications() as n"))[0].n).toBe(avant + 1);
    await commeCompte(base, c.lea);
    expect((await lignes("select public.nombre_notifications() as n"))[0].n).toBe(0);
  });

  test("la liste des modérateurs n'est lisible par aucun compte, ni par l'API", async () => {
    await commeCompte(base, c.intrus);
    expect((await essayer("select * from prive.moderateurs")).refuse).toBe(true);
    expect((await essayer("insert into prive.moderateurs (compte) values ($1)", [c.intrus])).refuse).toBe(true);
  });
});
