import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import CadreAppli from "../../components/CadreAppli";
import ObjetUnivers from "../../components/ObjetUnivers";
import { CATEGORIES, type Categorie } from "../../lib/annonces";
import { annoncesExemple } from "../../lib/exemples";
import { lireSession } from "../../lib/session";
import { creerClientServeur } from "../../lib/supabase/serveur";
import { ilYa } from "../../lib/temps";
import { ignorerInvitation } from "./invitations";
import { lireMesDemandes, lireMesInvitations, lireMessagesNonLus, STATUTS, type Demande, type Invitation } from "./lire";

export const metadata: Metadata = { title: "Mes demandes" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// Mes demandes (C3) : reçues (à accepter ou refuser) et envoyées. Elles restent visibles quand l'annonce est
// pourvue. La base ne renvoie que les demandes dont je suis participant (règle d'or 3). Troisième onglet (G4) : les
// invitations reçues sur des annonces « Besoin ».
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
  const recherche = await searchParams;
  const vue = recherche.vue === "envoyees" ? "envoyees" : recherche.vue === "invitations" ? "invitations" : "recues";
  const [lues, nonLus, invitations] = await Promise.all([lireMesDemandes(), lireMessagesNonLus(), lireMesInvitations(session.id)]);
  // Une demande avec des messages non lus compte comme nouvelle (F3)
  // I1 : une demande sur une annonce d'exemple (demandes simulées du 19/11) porte l'étiquette « Exemple »
  const exemples = lues?.length ? await annoncesExemple(await creerClientServeur(), lues.map((d) => d.annonce)) : new Set<string>();
  const toutes = lues?.map((d) => ({ ...d, nouvelle: d.nouvelle || (nonLus.get(d.id) ?? 0) > 0, messages: nonLus.get(d.id) ?? 0, exemple: exemples.has(d.annonce) }));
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
  const invitationsNouvelles = invitations?.filter((i) => !i.vue).length ?? 0;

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
        <Link href="/demandes?vue=invitations" aria-current={vue === "invitations" ? "page" : undefined} className="onglet" scroll={false}>
          Invitations <span className="onglet-nombre">{invitations?.length ?? 0}</span>
          {invitationsNouvelles ? <span className="point-nouveau" aria-label={`${invitationsNouvelles} nouvelle${invitationsNouvelles > 1 ? "s" : ""}`} /> : null}
        </Link>
      </nav>

      {vue === "invitations" ? (
        <Invitations invitations={invitations} ignoree={recherche.ignoree === "1"} erreur={recherche.erreur === "1"} />
      ) : liste.length === 0 ? (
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
                <ObjetUnivers univers={(CATEGORIES.find((c) => c.id === d.categorie)?.id ?? "autre") as Categorie} taille="48px" className="ligne-annonce-objet" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <h2 className="titre-ligne">
                    <Link href={`/demandes/${d.id}`} className="lien-carte">
                      {d.nouvelle ? <span className="sr-only">Nouveau : </span> : null}
                      {d.recue ? `${d.prenom_autre} veut te contacter` : `Ta demande à ${d.prenom_autre}`}
                    </Link>
                  </h2>
                  <p className="texte-ligne">« {d.titre} »</p>
                  <p className="texte-ligne doux">
                    {d.exemple ? <span className="pastille-exemple">Exemple</span> : null}
                    {d.exemple ? " " : null}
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

// G4 : les invitations reçues. « Voir l'annonce » l'ouvre (et éteint le badge) ; « Ignorer » la retire de la liste.
function Invitations({ invitations, ignoree, erreur }: { invitations: Invitation[] | null; ignoree: boolean; erreur: boolean }) {
  if (!invitations) {
    return (
      <p role="alert" className="message-erreur">
        Impossible de charger tes invitations : vérifie ta connexion, puis recharge la page.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {ignoree ? (
        <p role="status" className="message-ok">
          Invitation ignorée : l’auteur n’en est pas prévenu.
        </p>
      ) : null}
      {erreur ? (
        <p role="alert" className="message-erreur">
          L’invitation n’a pas pu être ignorée. Réessaie dans un instant.
        </p>
      ) : null}
      {invitations.length === 0 ? (
        <div className="etat-vide-simple">
          <p className="titre-annonce text-[26px]">Aucune invitation pour l’instant</p>
          <p className="text-sur-feuille-doux">Quand un élève cherchera un talent que tu as, il pourra t’inviter à répondre à son annonce. Ajoute tes compétences pour être suggéré.</p>
          <Link href="/profil/competences" className="btn btn-citron self-start">
            Mes compétences
          </Link>
        </div>
      ) : (
        <ul className="liste-demandes" aria-label="Invitations reçues">
          {invitations.map((inv, i) => (
            <li key={inv.id} className="apparition" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
              <article className="ligne-demande" data-nouvelle={!inv.vue}>
                <ObjetUnivers univers={(CATEGORIES.find((c) => c.id === inv.categorie)?.id ?? "autre") as Categorie} taille="48px" className="ligne-annonce-objet" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <h2 className="titre-ligne">
                    {inv.ouverte ? (
                      <Link href={`/annonces/${inv.annonce}`} className="lien-carte">
                        {!inv.vue ? <span className="sr-only">Nouveau : </span> : null}
                        {inv.prenom_auteur} t’invite sur son besoin
                      </Link>
                    ) : (
                      `${inv.prenom_auteur} t’avait invité·e`
                    )}
                  </h2>
                  <p className="texte-ligne">{inv.titre ? `« ${inv.titre} »` : "Annonce close"}</p>
                  <p className="texte-ligne doux">{ilYa(new Date(inv.cree_le))}</p>
                </div>
                <form action={ignorerInvitation} className="relative z-10">
                  <input type="hidden" name="invitation" value={inv.id} />
                  <button type="submit" className="lien-feuille" aria-label={`Ignorer l’invitation de ${inv.prenom_auteur}`}>
                    Ignorer
                  </button>
                </form>
                {!inv.vue ? <span className="point-nouveau" aria-hidden="true" /> : null}
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
