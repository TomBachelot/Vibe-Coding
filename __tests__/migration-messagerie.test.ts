// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, commeCompte, commeVisiteur, comptesDeTest, creerBase, lireMigration, type ComptesDeTest } from "./outils/base";
import { outilsEssais } from "./outils/essais";

// Lot F (palier 2) : la conversation d'une demande acceptée (F1 à F3). Règle d'or 3 : seuls ses deux participants la
// lisent ; Intrus : 0 ligne. Messages de 1 à 1 000 caractères, badge tant qu'ils ne sont pas lus.
let base: PGlite;
let c: ComptesDeTest;
const { essayer, lignes, publier, demander, repondre, miseEnRelation } = outilsEssais(() => base);

beforeAll(async () => {
  base = await creerBase();
  c = await comptesDeTest(base);
}, 60_000);

beforeEach(async () => {
  await commeAdministrateur(base);
  await base.exec("begin");
});

afterEach(async () => {
  await base.exec("rollback");
});

async function ecrire(qui: string, demande: string, texte: string) {
  await commeCompte(base, qui);
  return essayer("insert into public.messages (demande, texte) values ($1, $2) returning id, expediteur", [demande, texte]);
}

describe("F1 : la conversation n'existe qu'après accord", () => {
  test("avant l'accord ou après un refus, ni Léa ni Sam ne peuvent écrire", async () => {
    const annonce = await publier(c.sam);
    const demande = await demander(c.lea, annonce);
    expect((await ecrire(c.lea, demande, "Coucou !")).refuse).toBe(true);
    expect((await ecrire(c.sam, demande, "Coucou !")).refuse).toBe(true);
    await repondre(c.sam, demande, "refusee");
    expect((await ecrire(c.lea, demande, "Dommage")).refuse).toBe(true);
  });

  test("après l'accord, Sam et Léa s'écrivent ; l'expéditeur est toujours le compte connecté", async () => {
    const { demande } = await miseEnRelation(c);
    const r = await ecrire(c.lea, demande, "Super, merci Sam ! On se cale un appel ?");
    expect(r.refuse).toBe(false);
    expect(r.rows[0].expediteur).toBe(c.lea);
    expect((await ecrire(c.sam, demande, "Avec plaisir 📸")).refuse).toBe(false);
    await commeCompte(base, c.lea);
    expect(await lignes("select texte from public.messages where demande = $1 order by cree_le, texte", [demande])).toHaveLength(2);
    await commeCompte(base, c.sam);
    expect(await lignes("select texte from public.messages where demande = $1", [demande])).toHaveLength(2);
  });

  test("personne n'écrit au nom de l'autre, ni ne choisit sa date ou l'état « lu »", async () => {
    const { demande } = await miseEnRelation(c);
    await commeCompte(base, c.lea);
    expect((await essayer("insert into public.messages (demande, texte, expediteur) values ($1, 'Faux message', $2)", [demande, c.sam])).refuse).toBe(true);
    expect((await essayer("insert into public.messages (demande, texte, lu) values ($1, 'Déjà lu ?', true)", [demande])).refuse).toBe(true);
    expect((await essayer("insert into public.messages (demande, texte, cree_le) values ($1, 'Du passé', now() - interval '1 year')", [demande])).refuse).toBe(true);
  });

  test("1 000 caractères au plus, jamais vide, sans caractère de contrôle ; emojis et accents comptent pour un", async () => {
    const { demande } = await miseEnRelation(c);
    expect((await ecrire(c.lea, demande, "é".repeat(1000))).refuse).toBe(false);
    expect((await ecrire(c.lea, demande, "🎉".repeat(1000))).refuse).toBe(false);
    expect((await ecrire(c.lea, demande, "a".repeat(1001))).refuse).toBe(true);
    expect((await ecrire(c.lea, demande, "")).refuse).toBe(true);
    expect((await ecrire(c.lea, demande, "   ")).refuse).toBe(true);
    expect((await ecrire(c.lea, demande, "bip\u0007")).refuse).toBe(true);
  });

  test("anti-flood : 20 messages par minute au plus et par compte", async () => {
    const { demande } = await miseEnRelation(c);
    for (let i = 0; i < 20; i++) expect((await ecrire(c.lea, demande, `Message ${i + 1}`)).refuse).toBe(false);
    const r = await ecrire(c.lea, demande, "Un de trop");
    expect(r.refuse).toBe(true);
    expect(r.message).toMatch(/trop de messages/i);
    expect((await ecrire(c.sam, demande, "Moi je peux encore")).refuse).toBe(false);
  });
});

describe("règle d'or 3 : Intrus ne lit ni n'écrit rien", () => {
  test("Intrus : lecture directe = 0 ligne, même avec l'identifiant de la demande ; écriture refusée", async () => {
    const { demande } = await miseEnRelation(c);
    await ecrire(c.lea, demande, "Message privé entre Léa et Sam");
    await commeCompte(base, c.intrus);
    expect(await lignes("select * from public.messages")).toHaveLength(0);
    expect(await lignes("select * from public.messages where demande = $1", [demande])).toHaveLength(0);
    expect((await ecrire(c.intrus, demande, "Je m'incruste")).refuse).toBe(true);
    await commeCompte(base, c.intrus);
    expect((await essayer("update public.messages set lu = true where demande = $1", [demande])).lignes).toBe(0);
    expect((await essayer("delete from public.messages where demande = $1", [demande])).lignes).toBe(0);
    expect(await lignes("select * from public.messages_non_lus()")).toHaveLength(0);
  });

  test("un visiteur sans compte ne lit rien et ne peut rien appeler", async () => {
    const { demande } = await miseEnRelation(c);
    await ecrire(c.lea, demande, "Message privé");
    await commeVisiteur(base);
    const r = await essayer("select * from public.messages");
    expect(r.refuse || r.lignes === 0).toBe(true);
    expect((await essayer("select public.messages_non_lus()")).refuse).toBe(true);
  });

  test("personne ne modifie ni ne supprime un message (le sien compris) : seul « lu » change, par le destinataire", async () => {
    const { demande } = await miseEnRelation(c);
    await ecrire(c.lea, demande, "Premier message");
    await commeCompte(base, c.lea);
    expect((await essayer("update public.messages set texte = 'Modifié' where demande = $1", [demande])).refuse).toBe(true);
    expect((await essayer("update public.messages set lu = true where demande = $1", [demande])).lignes).toBe(0);
    expect((await essayer("delete from public.messages where demande = $1", [demande])).refuse).toBe(true);
    await commeCompte(base, c.sam);
    expect((await essayer("update public.messages set lu = true where demande = $1", [demande])).lignes).toBe(1);
    expect((await essayer("update public.messages set lu = false where demande = $1", [demande])).refuse).toBe(true);
  });
});

describe("F3 : badge des messages non lus", () => {
  const nombre = async (qui: string) => {
    await commeCompte(base, qui);
    return (await lignes("select public.nombre_notifications() as n"))[0].n;
  };

  test("un message reçu compte pour le destinataire jusqu'à sa lecture, jamais pour l'expéditeur", async () => {
    const { demande } = await miseEnRelation(c);
    await commeCompte(base, c.lea);
    await base.query("update public.demandes set vue_par_demandeur = true where id = $1", [demande]);
    expect(await nombre(c.sam)).toBe(0);
    await ecrire(c.lea, demande, "Tu es dispo samedi ?");
    await ecrire(c.lea, demande, "Pour le gala");
    expect(await nombre(c.sam)).toBe(2);
    expect(await nombre(c.lea)).toBe(0);
    await commeCompte(base, c.sam);
    expect(await lignes("select demande, nombre from public.messages_non_lus()")).toEqual([{ demande, nombre: 2 }]);
    await base.query("update public.messages set lu = true where demande = $1 and expediteur <> $2", [demande, c.sam]);
    expect(await nombre(c.sam)).toBe(0);
  });
});

describe("temps réel et suppression du compte", () => {
  test("la table des messages est publiée pour le temps réel de Supabase (la RLS s'y applique)", async () => {
    const autre = await creerBase({ sauf: "20261214120000_messagerie_moderation.sql" });
    await autre.exec("create publication supabase_realtime");
    await autre.exec(lireMigration("20261214120000_messagerie_moderation.sql"));
    const { rows } = await autre.query("select tablename from pg_publication_tables where pubname = 'supabase_realtime'");
    expect(rows).toEqual([{ tablename: "messages" }]);
    await autre.close();
  }, 60_000);

  test("Sam supprime son compte : la conversation disparaît avec la demande", async () => {
    const { demande } = await miseEnRelation(c);
    await ecrire(c.lea, demande, "Message");
    await commeCompte(base, c.sam);
    await base.query("select public.supprimer_mon_compte()");
    await commeAdministrateur(base);
    expect(await lignes("select 1 from public.messages where demande = $1", [demande])).toHaveLength(0);
  });
});
