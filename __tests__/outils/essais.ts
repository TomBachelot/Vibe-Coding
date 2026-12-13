// Outils partagés des tests de la base (lots E à H) : un essai qui peut être refusé sans casser la transaction du
// test, une lecture simple, et les gestes courants de Sam et Léa (publier, demander, accepter).
import type { PGlite } from "@electric-sql/pglite";
import { commeCompte, type ComptesDeTest } from "./base";

export type Essai = { refuse: boolean; lignes: number; rows: Record<string, unknown>[]; message?: string };

export function outilsEssais(base: () => PGlite) {
  async function essayer(sql: string, params: unknown[] = []): Promise<Essai> {
    await base().exec("savepoint essai");
    try {
      const r = await base().query(sql, params);
      await base().exec("release savepoint essai");
      return { refuse: false, lignes: r.affectedRows || r.rows.length, rows: r.rows as Record<string, unknown>[] };
    } catch (e) {
      await base().exec("rollback to savepoint essai");
      return { refuse: true, lignes: 0, rows: [], message: (e as Error).message };
    }
  }

  const lignes = async (sql: string, params: unknown[] = []) => (await base().query<Record<string, unknown>>(sql, params)).rows;

  // Une annonce publiée par ce compte ; renvoie son identifiant
  async function publier(
    qui: string,
    a: { type?: string; categorie?: string; titre?: string; description?: string } = {},
  ): Promise<string> {
    await commeCompte(base(), qui);
    const { rows } = await base().query<{ id: string }>(
      "insert into public.annonces (type, categorie, titre, description) values ($1, $2, $3, $4) returning id",
      [a.type ?? "propose", a.categorie ?? "photo", a.titre ?? "Photos de vos soirées", a.description ?? "Je fais des photos de soirées avec mon reflex, retouches comprises."],
    );
    return rows[0].id;
  }

  // Ce compte demande le contact sur l'annonce ; renvoie l'identifiant de la demande
  async function demander(qui: string, annonce: string, message = "Bonjour, on organise le gala de l'asso le 12 décembre, tu serais dispo ?"): Promise<string> {
    await commeCompte(base(), qui);
    const { rows } = await base().query<{ id: string }>("insert into public.demandes (annonce, message) values ($1, $2) returning id", [annonce, message]);
    return rows[0].id;
  }

  async function repondre(qui: string, demande: string, statut: "acceptee" | "refusee") {
    await commeCompte(base(), qui);
    await base().query("update public.demandes set statut = $1 where id = $2", [statut, demande]);
  }

  // Le cas de la démo : Sam publie, Léa demande, Sam accepte. Renvoie l'annonce et la demande.
  async function miseEnRelation(c: ComptesDeTest) {
    const annonce = await publier(c.sam);
    const demande = await demander(c.lea, annonce);
    await repondre(c.sam, demande, "acceptee");
    return { annonce, demande };
  }

  return { essayer, lignes, publier, demander, repondre, miseEnRelation };
}
