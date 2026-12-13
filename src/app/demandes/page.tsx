import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import CadreAppli from "../../components/CadreAppli";
import IconeCategorie from "../../components/IconeCategorie";
import { CATEGORIES, type Categorie } from "../../lib/annonces";
import { lireSession } from "../../lib/session";
import { ilYa } from "../../lib/temps";
import { lireMesDemandes, lireMessagesNonLus, STATUTS, type Demande } from "./lire";

export const metadata: Metadata = { title: "Mes demandes" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Mes demandes (C3) : reçues (à accepter ou refuser) et envoyées. Elles restent visibles quand l'annonce est
// pourvue. La base ne renvoie que les demandes dont je suis participant (règle d'or 3).
export default function Page({ searchParams }: Props) {
  return (
    <CadreAppli titre="Mes demandes" sousTitre="Les mises en relation qui te concernent, reçues et envoyées." actif="demandes">
      <Suspense fallback={<p role="status" className="text-[15px] text-sur-feuille-doux">Chargement de tes demandes…</p>}>
        <Demandes searchParams={searchParams} />
      </Suspense>
    </CadreAppli>
  );
}

async function Demandes({ searchParams }: Props) {
  const session = await lireSession();
  if (!session) redirect(`/connexion?suite=${encodeURIComponent("/demandes")}`);
  const vue = (await searchParams).vue === "envoyees" ? "envoyees" : "recues";
  const [lues, nonLus] = await Promise.all([lireMesDemandes(), lireMessagesNonLus()]);
  // Une demande avec des messages non lus compte comme nouvelle (F3)
  const toutes = lues?.map((d) => ({ ...d, nouvelle: d.nouvelle || (nonLus.get(d.id) ?? 0) > 0, messages: nonLus.get(d.id) ?? 0 }));
  if (!toutes) {
    return (
      <p role="alert" className="message-erreur">
        Impossible de charger tes demandes : vérifie ta connexion, puis recharge la page.
      </p>
    );
  }
  const recues = toutes.filter((d) => d.recue);
  const envoyees = toutes.filter((d) => !d.recue);
  const liste = vue === "recues" ? recues : envoyees;
  const nouvelles = (l: Demande[]) => l.filter((d) => d.nouvelle).length;

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Reçues ou envoyées" className="onglets">
        <Link href="/demandes" aria-current={vue === "recues" ? "page" : undefined} className="onglet" scroll={false}>
          Reçues <span className="onglet-nombre">{recues.length}</span>
          {nouvelles(recues) ? <span className="point-nouveau" aria-label={`${nouvelles(recues)} nouvelle${nouvelles(recues) > 1 ? "s" : ""}`} /> : null}
        </Link>
        <Link href="/demandes?vue=envoyees" aria-current={vue === "envoyees" ? "page" : undefined} className="onglet" scroll={false}>
          Envoyées <span className="onglet-nombre">{envoyees.length}</span>
          {nouvelles(envoyees) ? <span className="point-nouveau" aria-label={`${nouvelles(envoyees)} nouvelle${nouvelles(envoyees) > 1 ? "s" : ""}`} /> : null}
        </Link>
      </nav>

      {liste.length === 0 ? (
        <div className="etat-vide-simple">
          <p className="titre-annonce text-[26px]">{vue === "recues" ? "Aucune demande reçue pour l’instant" : "Tu n’as encore rien demandé"}</p>
          <p className="text-sur-feuille-doux">
            {vue === "recues" ? "Quand quelqu’un s’intéressera à une de tes annonces, sa demande arrivera ici." : "Trouve un talent ou un coup de main dans les annonces, puis demande le contact."}
          </p>
          <Link href={vue === "recues" ? "/annonces/publier" : "/annonces"} className="btn btn-citron self-start">
            {vue === "recues" ? "Publier une annonce" : "Voir les annonces"}
          </Link>
        </div>
      ) : (
        <ul className="liste-demandes" aria-label={vue === "recues" ? "Demandes reçues" : "Demandes envoyées"}>
          {liste.map((d, i) => (
            <li key={d.id} className="apparition" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
              <article className="ligne-demande" data-statut={d.statut} data-nouvelle={d.nouvelle}>
                <span className="vignette-ronde" data-univers={d.categorie} aria-hidden="true">
                  <IconeCategorie categorie={(CATEGORIES.find((c) => c.id === d.categorie)?.id ?? "autre") as Categorie} taille={24} />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <h2 className="titre-ligne">
                    <Link href={`/demandes/${d.id}`} className="lien-carte">
                      {d.nouvelle ? <span className="sr-only">Nouveau : </span> : null}
                      {d.recue ? `${d.prenom_autre} veut te contacter` : `Ta demande à ${d.prenom_autre}`}
                    </Link>
                  </h2>
                  <p className="texte-ligne">« {d.titre} »</p>
                  <p className="texte-ligne doux">
                    {ilYa(new Date(d.cree_le))}
                    {d.messages ? ` · ${d.messages} nouveau${d.messages > 1 ? "x" : ""} message${d.messages > 1 ? "s" : ""}` : ""}
                  </p>
                </div>
                <span className="pastille-statut" data-statut={d.statut}>
                  {STATUTS[d.statut]}
                </span>
                {d.nouvelle ? <span className="point-nouveau" aria-hidden="true" /> : null}
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
