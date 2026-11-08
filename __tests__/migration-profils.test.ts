// @vitest-environment node
import { beforeEach, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, commeCompte, commeVisiteur, creerBase, inscrire } from "./outils/base";

let base: PGlite;

beforeEach(async () => {
  base = await creerBase();
});

// Une requête refusée par la base renvoie une erreur ; acceptée, le nombre de lignes touchées
async function essayer(sql: string) {
  try {
    const r = await base.query(sql);
    return { refuse: false, lignes: r.affectedRows ?? r.rows.length };
  } catch (e) {
    return { refuse: true, message: (e as Error).message };
  }
}

// Comptes en @mail-esd.com : la base refuse toute autre adresse (voir migration-ecole.test.ts)
describe("migration des profils (base de données)", () => {
  test("une inscription crée le profil public, avec le prénom nettoyé", async () => {
    const id = await inscrire(base, "lea@mail-esd.com", { prenom: "  Léa  " });
    const { rows } = await base.query<{ id: string; prenom: string }>("select id, prenom from public.profils");
    expect(rows).toEqual([{ id, prenom: "Léa" }]);
  });

  test.each(["06 12 34 56 78", "sam@mail.fr", "Léa https://site.fr", "<script>", "Léa\u0007", "", "   ", "A".repeat(41)])(
    "un prénom interdit (« %s ») bloque l'inscription dans la base, même sans passer par l'appli",
    async (prenom) => {
      await expect(inscrire(base, "pirate@mail-esd.com", { prenom })).rejects.toThrow();
      expect((await base.query("select count(*)::int as n from auth.users")).rows).toEqual([{ n: 0 }]);
    },
  );

  test("un prénom absent bloque aussi l'inscription", async () => {
    await expect(inscrire(base, "pirate@mail-esd.com", {})).rejects.toThrow();
  });

  test("le profil public est lisible par un visiteur et par un compte (exception prévue par la fiche)", async () => {
    const sam = await inscrire(base, "sam@mail-esd.com", { prenom: "Sam" });
    await commeVisiteur(base);
    expect((await base.query("select prenom from public.profils")).rows).toEqual([{ prenom: "Sam" }]);
    await commeCompte(base, sam);
    expect((await base.query("select prenom from public.profils")).rows).toEqual([{ prenom: "Sam" }]);
  });

  test("un visiteur ne peut ni créer, ni modifier, ni supprimer un profil", async () => {
    const sam = await inscrire(base, "sam@mail-esd.com", { prenom: "Sam" });
    await commeVisiteur(base);
    expect(await essayer("insert into public.profils (id, prenom) values (gen_random_uuid(), 'Pirate')")).toMatchObject({ refuse: true });
    expect(await essayer(`update public.profils set prenom = 'Pirate' where id = '${sam}'`)).toMatchObject({ refuse: true });
    expect(await essayer(`delete from public.profils where id = '${sam}'`)).toMatchObject({ refuse: true });
    await commeAdministrateur(base);
    expect((await base.query("select prenom from public.profils")).rows).toEqual([{ prenom: "Sam" }]);
  });

  test("Intrus ne peut ni créer, ni modifier, ni supprimer le profil de Sam, ni le sien en direct", async () => {
    const sam = await inscrire(base, "sam@mail-esd.com", { prenom: "Sam" });
    const intrus = await inscrire(base, "intrus@mail-esd.com", { prenom: "Intrus" });
    await commeCompte(base, intrus);
    expect(await essayer(`insert into public.profils (id, prenom) values ('${intrus}', 'Double')`)).toMatchObject({ refuse: true });
    expect(await essayer(`update public.profils set prenom = 'Pirate' where id = '${sam}'`)).toMatchObject({ refuse: true });
    expect(await essayer(`delete from public.profils where id = '${sam}'`)).toMatchObject({ refuse: true });
    expect(await essayer(`update public.profils set prenom = 'Autre' where id = '${intrus}'`)).toMatchObject({ refuse: true });
    await commeAdministrateur(base);
    expect((await base.query("select prenom from public.profils order by prenom")).rows).toEqual([{ prenom: "Intrus" }, { prenom: "Sam" }]);
  });

  test("le déclencheur ne peut pas être appelé directement par un visiteur ou un compte", async () => {
    const sam = await inscrire(base, "sam@mail-esd.com", { prenom: "Sam" });
    for (const qui of [() => commeVisiteur(base), () => commeCompte(base, sam)]) {
      await qui();
      expect(await essayer("select public.creer_profil()")).toMatchObject({ refuse: true });
    }
  });

  test("supprimer le compte supprime son profil (préparation de « Supprimer mon compte »)", async () => {
    const sam = await inscrire(base, "sam@mail-esd.com", { prenom: "Sam" });
    await base.query("delete from auth.users where id = $1", [sam]);
    expect((await base.query("select count(*)::int as n from public.profils")).rows).toEqual([{ n: 0 }]);
  });

  // Lot D (ton accord du 08/11) : le profil public de la fiche, c'est le prénom et les compétences. La base
  // refuse toute coordonnée dans les compétences (migration-competences-ia.test.ts). Aucune autre colonne.
  test("le profil public ne contient aucune coordonnée (ni email ni téléphone)", async () => {
    const { rows } = await base.query<{ column_name: string }>("select column_name from information_schema.columns where table_schema = 'public' and table_name = 'profils'");
    expect(rows.map((r) => r.column_name).sort()).toEqual(["competences", "cree_le", "id", "prenom"]);
  });
});

describe("règles valables pour toute la base (vérifiées à chaque migration)", () => {
  test("chaque table de public a la RLS activée", async () => {
    const { rows } = await base.query<{ table: string; rls: boolean }>(
      "select c.relname as table, c.relrowsecurity as rls from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'",
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const { table, rls } of rows) expect(rls, table).toBe(true);
  });

  test("aucune règle « using (true) », sauf la lecture des profils publics (exception documentée)", async () => {
    const { rows } = await base.query<{ table: string; commande: string }>(
      "select tablename as table, cmd as commande from pg_policies where schemaname = 'public' and (qual = 'true' or with_check = 'true')",
    );
    expect(rows).toEqual([{ table: "profils", commande: "SELECT" }]);
  });

  test("les fonctions « security definer » fixent un search_path vide (pas de détournement par un autre schéma)", async () => {
    const { rows } = await base.query<{ nom: string; config: string[] | null }>(
      "select p.proname as nom, p.proconfig as config from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef",
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const { nom, config } of rows) expect(config, nom).toContain('search_path=""');
  });
});
