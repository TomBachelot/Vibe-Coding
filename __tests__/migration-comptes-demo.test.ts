// @vitest-environment node
import { beforeAll, describe, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { commeAdministrateur, creerBase, inscrire, lireMigration } from "./outils/base";

// Comptes de démo (lot I3, 13/12, accord de Tom) : la migration active les deux adresses de démo, et elles seules,
// comme le clic sur le lien de l'email. Aucun autre compte n'est touché, aucun mot de passe n'est écrit, et les
// comptes de démo ne deviennent ni « exemple » ni modérateurs.
const MIGRATION = "20261217120000_comptes_demo.sql";
const SAM = "trokeo-demo-sam@mail-esp.com";
const LEA = "trokeo-demo-lea@mail-esp.com";
let base: PGlite;

async function etat(email: string) {
  const { rows } = await base.query<{ actif: boolean; exemple: string | null; mdp: string | null }>(
    "select email_confirmed_at is not null as actif, raw_app_meta_data ->> 'exemple' as exemple, encrypted_password as mdp from auth.users where email = $1",
    [email],
  );
  return rows[0];
}

beforeAll(async () => {
  base = await creerBase({ sauf: MIGRATION });
  await commeAdministrateur(base);
  // Un vrai compte inscrit avant (le 1er compte réel), puis les deux comptes de démo et un compte pas encore activé
  await inscrire(base, "tom@mail-esd.com", { prenom: "Tom", campus: "bordeaux" });
  await base.query("update auth.users set email_confirmed_at = now() - interval '30 days', created_at = now() - interval '30 days' where email = 'tom@mail-esd.com'");
  await inscrire(base, SAM, { prenom: "Sam", campus: "bordeaux" });
  await inscrire(base, LEA, { prenom: "Léa", campus: "bordeaux" });
  await inscrire(base, "pas-encore@mail-esd.com", { prenom: "Noé", campus: "bordeaux" });
  await base.exec(lireMigration(MIGRATION));
}, 60_000);

describe("comptes de démo", () => {
  test("les deux adresses de démo sont activées", async () => {
    expect((await etat(SAM)).actif).toBe(true);
    expect((await etat(LEA)).actif).toBe(true);
  });

  test("un autre compte pas encore activé le reste", async () => {
    expect((await etat("pas-encore@mail-esd.com")).actif).toBe(false);
  });

  test("ni « exemple », ni mot de passe écrit par la migration", async () => {
    for (const email of [SAM, LEA]) {
      const e = await etat(email);
      expect(e.exemple).toBeNull();
      expect(e.mdp ?? "").toBe("");
    }
    expect(lireMigration(MIGRATION)).not.toMatch(/encrypted_password|crypt\(/);
  });

  test("leur profil et leur campus viennent de l'inscription, comme pour tout compte", async () => {
    const { rows } = await base.query<{ prenom: string; campus: string }>(
      "select p.prenom, pr.campus from auth.users u join public.profils p on p.id = u.id join public.preferences pr on pr.id = u.id where u.email in ($1, $2) order by p.prenom",
      [SAM, LEA],
    );
    expect(rows).toEqual([
      { prenom: "Léa", campus: "bordeaux" },
      { prenom: "Sam", campus: "bordeaux" },
    ]);
  });

  test("ils ne deviennent pas modérateurs", async () => {
    const { rows } = await base.query<{ email: string }>("select u.email from prive.moderateurs m join auth.users u on u.id = m.compte");
    expect(rows.map((r) => r.email)).not.toContain(SAM);
    expect(rows.map((r) => r.email)).not.toContain(LEA);
  });

  test("rejouée, elle ne change rien", async () => {
    await base.exec(lireMigration(MIGRATION));
    expect((await etat("pas-encore@mail-esd.com")).actif).toBe(false);
  });
});
