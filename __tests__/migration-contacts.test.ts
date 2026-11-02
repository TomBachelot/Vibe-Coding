// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, commeCompte, commeVisiteur, comptesDeTest, creerBase, type ComptesDeTest } from "./outils/base";

// Lot C (palier 1) : coordonnées, demandes de contact, accord, notifications, suppression du compte.
// Les trois règles d'or, prouvées dans la base avec Sam (propose), Léa (cherche) et Intrus.
let base: PGlite;
let c: ComptesDeTest;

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

async function essayer(sql: string, params: unknown[] = []) {
  await base.exec("savepoint essai");
  try {
    const r = await base.query(sql, params);
    await base.exec("release savepoint essai");
    return { refuse: false, lignes: r.affectedRows || r.rows.length, rows: r.rows as Record<string, unknown>[] };
  } catch (e) {
    await base.exec("rollback to savepoint essai");
    return { refuse: true, lignes: 0, rows: [], message: (e as Error).message };
  }
}

const lignes = async (sql: string, params: unknown[] = []) => (await base.query<Record<string, unknown>>(sql, params)).rows;

// Sam publie « Photos de vos soirées » ; renvoie l'identifiant de l'annonce
async function annonceDeSam() {
  await commeCompte(base, c.sam);
  const { rows } = await base.query<{ id: string }>(
    "insert into public.annonces (type, categorie, titre, description) values ('propose', 'photo', 'Photos de vos soirées', 'Je fais des photos de soirées avec mon reflex, retouches comprises.') returning id",
  );
  return rows[0].id;
}

// Léa demande le contact ; renvoie l'identifiant de la demande
async function demandeDeLea(annonce: string, message = "Bonjour Sam, on organise le gala de l'asso le 12 décembre, tu serais dispo ?") {
  await commeCompte(base, c.lea);
  const { rows } = await base.query<{ id: string }>("insert into public.demandes (annonce, message) values ($1, $2) returning id", [annonce, message]);
  return rows[0].id;
}

async function repondre(demande: string, statut: "acceptee" | "refusee", qui = c.sam) {
  await commeCompte(base, qui);
  return essayer("update public.demandes set statut = $1 where id = $2", [statut, demande]);
}

describe("C1 : coordonnées (table à part) et profil", () => {
  test("créées à l'inscription avec l'email du compte, sans téléphone", async () => {
    expect(await lignes("select email, telephone from public.coordonnees where id = $1", [c.sam])).toEqual([{ email: "sam.test@mail-esd.com", telephone: null }]);
  });

  test("chacun lit les siennes ; ni Léa, ni Intrus, ni un visiteur ne lisent celles de Sam", async () => {
    await commeCompte(base, c.sam);
    expect(await lignes("select email from public.coordonnees")).toEqual([{ email: "sam.test@mail-esd.com" }]);
    for (const qui of [c.lea, c.intrus]) {
      await commeCompte(base, qui);
      expect(await lignes("select * from public.coordonnees where id = $1", [c.sam])).toHaveLength(0);
    }
    await commeVisiteur(base);
    expect((await essayer("select * from public.coordonnees")).refuse).toBe(true);
  });

  test.each(["0612345678", "0712345678", "+33612345678", "+33712345678"])("téléphone accepté : %s", async (tel) => {
    await commeCompte(base, c.sam);
    expect(await essayer("update public.coordonnees set telephone = $1 where id = $2", [tel, c.sam])).toMatchObject({ refuse: false, lignes: 1 });
  });

  test.each(["12345", "0112345678", "06 12 34 56 78", "061234567", "+3361234567", "+44612345678", "06123456789"])("téléphone refusé par la base : %s", async (tel) => {
    await commeCompte(base, c.sam);
    expect((await essayer("update public.coordonnees set telephone = $1 where id = $2", [tel, c.sam])).refuse).toBe(true);
  });

  test("Intrus ne peut pas changer le téléphone de Sam ; Sam ne change pas son email en direct", async () => {
    await commeCompte(base, c.intrus);
    expect((await essayer("update public.coordonnees set telephone = '0612345678' where id = $1", [c.sam])).lignes).toBe(0);
    await commeCompte(base, c.sam);
    expect((await essayer("update public.coordonnees set email = 'autre@mail-esd.com' where id = $1", [c.sam])).refuse).toBe(true);
  });

  test("un changement d'adresse du compte est recopié dans les coordonnées", async () => {
    await base.query("update auth.users set email = 'sam.photo@mail-esd.com' where id = $1", [c.sam]);
    expect(await lignes("select email from public.coordonnees where id = $1", [c.sam])).toEqual([{ email: "sam.photo@mail-esd.com" }]);
  });

  test("« apparaître dans les suggestions » : oui par défaut, à part du profil public, lu et modifié par soi seul", async () => {
    expect(await lignes("select suggestions from public.preferences where id = $1", [c.sam])).toEqual([{ suggestions: true }]);
    await commeCompte(base, c.sam);
    expect(await essayer("update public.preferences set suggestions = false where id = $1", [c.sam])).toMatchObject({ lignes: 1 });
    await commeCompte(base, c.intrus);
    expect(await lignes("select * from public.preferences where id = $1", [c.sam])).toHaveLength(0);
    expect((await essayer("update public.preferences set suggestions = true where id = $1", [c.sam])).lignes).toBe(0);
    await commeVisiteur(base);
    expect((await essayer("select * from public.preferences")).refuse).toBe(true);
    await commeAdministrateur(base);
    expect(await lignes("select suggestions from public.preferences where id = $1", [c.sam])).toEqual([{ suggestions: false }]);
  });
});

describe("C2 : demander le contact", () => {
  test("Léa demande le contact à Sam : la demande lui est adressée, en attente", async () => {
    const annonce = await annonceDeSam();
    const id = await demandeDeLea(annonce);
    await commeAdministrateur(base);
    expect(await lignes("select demandeur, destinataire, statut, vue_par_destinataire from public.demandes where id = $1", [id])).toEqual([
      { demandeur: c.lea, destinataire: c.sam, statut: "en_attente", vue_par_destinataire: false },
    ]);
  });

  test.each([
    ["un message vide", ""],
    ["un message de 501 caractères", "M".repeat(501)],
    ["un numéro dans le message", "Appelle-moi au 06 12 34 56 78 stp"],
    ["un email dans le message", "Écris-moi à lea@gmail.com"],
  ])("refuse %s", async (_cas, message) => {
    const annonce = await annonceDeSam();
    await commeCompte(base, c.lea);
    expect((await essayer("insert into public.demandes (annonce, message) values ($1, $2)", [annonce, message])).refuse).toBe(true);
  });

  test("accepte un message de 500 caractères", async () => {
    const annonce = await annonceDeSam();
    await demandeDeLea(annonce, "M".repeat(500));
  });

  test("impossible sur sa propre annonce", async () => {
    const annonce = await annonceDeSam();
    expect(await essayer("insert into public.demandes (annonce, message) values ($1, 'Moi-même')", [annonce])).toMatchObject({
      refuse: true,
      message: expect.stringContaining("ta propre annonce"),
    });
  });

  test("impossible deux fois sur la même annonce, ni après un refus", async () => {
    const annonce = await annonceDeSam();
    const id = await demandeDeLea(annonce);
    await commeCompte(base, c.lea);
    expect((await essayer("insert into public.demandes (annonce, message) values ($1, 'Encore moi')", [annonce])).refuse).toBe(true);
    await repondre(id, "refusee");
    await commeCompte(base, c.lea);
    expect((await essayer("insert into public.demandes (annonce, message) values ($1, 'Et maintenant ?')", [annonce])).refuse).toBe(true);
  });

  test("impossible sur une annonce pourvue ou inexistante", async () => {
    const annonce = await annonceDeSam();
    await base.query("update public.annonces set statut = 'pourvue' where id = $1", [annonce]);
    await commeCompte(base, c.lea);
    expect((await essayer("insert into public.demandes (annonce, message) values ($1, 'Bonjour')", [annonce])).refuse).toBe(true);
    expect((await essayer("insert into public.demandes (annonce, message) values (gen_random_uuid(), 'Bonjour')")).refuse).toBe(true);
  });

  test("Léa ne peut ni forcer le statut, ni choisir le destinataire, ni écrire au nom d'Intrus ; un visiteur ne peut rien", async () => {
    const annonce = await annonceDeSam();
    await commeCompte(base, c.lea);
    for (const sql of [
      "insert into public.demandes (annonce, message, statut) values ($1, 'Bonjour', 'acceptee')",
      `insert into public.demandes (annonce, message, destinataire) values ($1, 'Bonjour', '${c.intrus}')`,
      `insert into public.demandes (annonce, message, demandeur) values ($1, 'Bonjour', '${c.intrus}')`,
    ]) {
      expect((await essayer(sql, [annonce])).refuse, sql).toBe(true);
    }
    await commeVisiteur(base);
    expect((await essayer("insert into public.demandes (annonce, message) values ($1, 'Bonjour')", [annonce])).refuse).toBe(true);
  });
});

describe("C3 : mes demandes (règle d'or 3 : lisibles par les deux participants seulement)", () => {
  test("Sam et Léa lisent la demande et son message ; Intrus : 0 ligne, même avec son identifiant", async () => {
    const id = await demandeDeLea(await annonceDeSam());
    for (const qui of [c.sam, c.lea]) {
      await commeCompte(base, qui);
      expect(await lignes("select message from public.demandes where id = $1", [id])).toHaveLength(1);
      expect(await lignes("select id from public.mes_demandes() where id = $1", [id])).toHaveLength(1);
    }
    await commeCompte(base, c.intrus);
    expect(await lignes("select * from public.demandes")).toHaveLength(0);
    expect(await lignes("select * from public.demandes where id = $1", [id])).toHaveLength(0);
    expect(await lignes("select * from public.mes_demandes()")).toHaveLength(0);
    await commeVisiteur(base);
    expect((await essayer("select * from public.demandes")).refuse).toBe(true);
    expect((await essayer("select * from public.mes_demandes()")).refuse).toBe(true);
  });

  test("mes_demandes donne le titre de l'annonce et le sens (reçue ou envoyée), même une fois l'annonce pourvue", async () => {
    const annonce = await annonceDeSam();
    const id = await demandeDeLea(annonce);
    await commeAdministrateur(base);
    await base.query("update public.annonces set statut = 'pourvue' where id = $1", [annonce]);
    await commeCompte(base, c.lea);
    expect(await lignes("select id, titre, recue, prenom_autre, statut_annonce from public.mes_demandes()")).toEqual([
      { id, titre: "Photos de vos soirées", recue: false, prenom_autre: "Sam", statut_annonce: "pourvue" },
    ]);
    await commeCompte(base, c.sam);
    expect(await lignes("select recue, prenom_autre from public.mes_demandes()")).toEqual([{ recue: true, prenom_autre: "Léa" }]);
  });

  test("Intrus ne peut ni modifier ni supprimer la demande", async () => {
    const id = await demandeDeLea(await annonceDeSam());
    await commeCompte(base, c.intrus);
    expect((await essayer("update public.demandes set statut = 'acceptee' where id = $1", [id])).lignes).toBe(0);
    expect((await essayer("delete from public.demandes where id = $1", [id])).lignes).toBe(0);
  });
});

describe("C4 : accepter ou refuser", () => {
  test("Sam accepte : la date de réponse est posée et Léa sera prévenue", async () => {
    const id = await demandeDeLea(await annonceDeSam());
    expect(await repondre(id, "acceptee")).toMatchObject({ refuse: false, lignes: 1 });
    await commeAdministrateur(base);
    const [d] = await lignes("select statut, repondue_le is not null as repondue, vue_par_demandeur from public.demandes where id = $1", [id]);
    expect(d).toEqual({ statut: "acceptee", repondue: true, vue_par_demandeur: false });
  });

  test("Léa ne peut pas accepter sa propre demande ; Intrus non plus", async () => {
    const id = await demandeDeLea(await annonceDeSam());
    expect((await repondre(id, "acceptee", c.lea)).refuse).toBe(true);
    expect((await repondre(id, "acceptee", c.intrus)).lignes).toBe(0);
  });

  test("une réponse est définitive : ni retour en attente, ni changement d'avis", async () => {
    const id = await demandeDeLea(await annonceDeSam());
    await repondre(id, "acceptee");
    expect((await repondre(id, "refusee")).refuse).toBe(true);
    await commeCompte(base, c.sam);
    expect((await essayer("update public.demandes set statut = 'en_attente' where id = $1", [id])).refuse).toBe(true);
  });
});

describe("C5 : coordonnées visibles seulement après accord (règle d'or 1)", () => {
  async function voit(qui: string, de: string) {
    await commeCompte(base, qui);
    return lignes("select email, telephone from public.coordonnees where id = $1", [de]);
  }

  test("avant accord : ni Léa ni Sam ne voient les coordonnées de l'autre", async () => {
    await commeCompte(base, c.sam);
    await base.query("update public.coordonnees set telephone = '0612345678' where id = $1", [c.sam]);
    await demandeDeLea(await annonceDeSam());
    expect(await voit(c.lea, c.sam)).toHaveLength(0);
    expect(await voit(c.sam, c.lea)).toHaveLength(0);
  });

  test("après accord : chacun voit l'email (et le téléphone) de l'autre ; Intrus ne voit jamais rien", async () => {
    await commeCompte(base, c.sam);
    await base.query("update public.coordonnees set telephone = '0612345678' where id = $1", [c.sam]);
    const id = await demandeDeLea(await annonceDeSam());
    await repondre(id, "acceptee");
    expect(await voit(c.lea, c.sam)).toEqual([{ email: "sam.test@mail-esd.com", telephone: "0612345678" }]);
    expect(await voit(c.sam, c.lea)).toEqual([{ email: "lea.test@mail-esd.com", telephone: null }]);
    expect(await voit(c.intrus, c.sam)).toHaveLength(0);
    expect(await voit(c.intrus, c.lea)).toHaveLength(0);
  });

  test("après un refus : rien n'est visible", async () => {
    const id = await demandeDeLea(await annonceDeSam());
    await repondre(id, "refusee");
    expect(await voit(c.lea, c.sam)).toHaveLength(0);
    expect(await voit(c.sam, c.lea)).toHaveLength(0);
  });
});

describe("C6 : notifications (demande reçue, demande acceptée)", () => {
  const nombre = async (qui: string) => {
    await commeCompte(base, qui);
    return (await lignes("select public.nombre_notifications() as n"))[0].n;
  };

  test("une demande reçue compte pour Sam, jusqu'à ce qu'il l'ouvre ; une acceptation compte pour Léa, jusqu'à ce qu'elle l'ouvre", async () => {
    const id = await demandeDeLea(await annonceDeSam());
    expect(await nombre(c.sam)).toBe(1);
    expect(await nombre(c.lea)).toBe(0);
    await commeCompte(base, c.sam);
    await base.query("update public.demandes set vue_par_destinataire = true where id = $1", [id]);
    expect(await nombre(c.sam)).toBe(0);
    await repondre(id, "acceptee");
    expect(await nombre(c.lea)).toBe(1);
    await commeCompte(base, c.lea);
    await base.query("update public.demandes set vue_par_demandeur = true where id = $1", [id]);
    expect(await nombre(c.lea)).toBe(0);
    expect(await nombre(c.intrus)).toBe(0);
  });

  test("chacun ne coche que ses propres notifications", async () => {
    const id = await demandeDeLea(await annonceDeSam());
    await commeCompte(base, c.lea);
    expect((await essayer("update public.demandes set vue_par_destinataire = true where id = $1", [id])).refuse).toBe(true);
    expect(await nombre(c.sam)).toBe(1);
  });
});

describe("C7 : supprimer mon compte", () => {
  test("Sam supprime son compte : compte, profil, coordonnées, annonces et demandes disparaissent ; Léa garde les siens", async () => {
    const annonce = await annonceDeSam();
    await demandeDeLea(annonce);
    await commeCompte(base, c.lea);
    const { rows } = await base.query<{ id: string }>(
      "insert into public.annonces (type, categorie, titre, description) values ('cherche', 'photo', 'Photographe pour le gala', 'Je cherche un photographe pour le gala de mon asso.') returning id",
    );
    await commeCompte(base, c.sam);
    await base.query("insert into public.demandes (annonce, message) values ($1, 'Je suis photographe, ça te dit ?')", [rows[0].id]);
    await base.query("select public.supprimer_mon_compte()");
    await commeAdministrateur(base);
    for (const [table, colonne] of [
      ["auth.users", "id"],
      ["public.profils", "id"],
      ["public.coordonnees", "id"],
      ["public.preferences", "id"],
      ["public.annonces", "auteur"],
    ]) {
      expect(await lignes(`select 1 from ${table} where ${colonne} = $1`, [c.sam]), table).toHaveLength(0);
    }
    expect(await lignes("select 1 from public.demandes where demandeur = $1 or destinataire = $1", [c.sam])).toHaveLength(0);
    expect(await lignes("select 1 from public.profils where id = $1", [c.lea])).toHaveLength(1);
    expect(await lignes("select titre from public.annonces where auteur = $1", [c.lea])).toEqual([{ titre: "Photographe pour le gala" }]);
  });

  test("Intrus qui appelle la suppression ne supprime que son propre compte ; un visiteur ne peut pas l'appeler", async () => {
    await commeCompte(base, c.intrus);
    await base.query("select public.supprimer_mon_compte()");
    await commeAdministrateur(base);
    expect(await lignes("select email from auth.users order by email")).toEqual([{ email: "lea.test@mail-esd.com" }, { email: "sam.test@mail-esd.com" }]);
    await commeVisiteur(base);
    expect((await essayer("select public.supprimer_mon_compte()")).refuse).toBe(true);
  });
});

describe("protections des nouvelles tables", () => {
  test("RLS activée ; aucune règle « using (true) » ; aucun droit pour un visiteur", async () => {
    for (const table of ["coordonnees", "demandes", "preferences"]) {
      expect(await lignes("select relrowsecurity as rls from pg_class where oid = $1::regclass", [`public.${table}`]), table).toEqual([{ rls: true }]);
      expect(await lignes("select 1 from pg_policies where tablename = $1 and (qual = 'true' or with_check = 'true')", [table])).toHaveLength(0);
      expect(await lignes(`select has_table_privilege('anon', 'public.${table}', 'SELECT') as s`)).toEqual([{ s: false }]);
    }
  });
});
