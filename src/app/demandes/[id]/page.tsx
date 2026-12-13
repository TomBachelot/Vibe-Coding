import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import CadreAppli from "../../../components/CadreAppli";
import ObjetUnivers from "../../../components/ObjetUnivers";
import { CATEGORIES, type Categorie } from "../../../lib/annonces";
import { annoncesExemple } from "../../../lib/exemples";
import { lireSession } from "../../../lib/session";
import { creerClientServeur } from "../../../lib/supabase/serveur";
import { afficherTelephone } from "../../../lib/telephone";
import { ilYa } from "../../../lib/temps";
import { repondre } from "../actions";
import { lireConversation } from "../conversation";
import { laisserAvis } from "../avis";
import ActualiserBadge from "../../../components/ActualiserBadge";
import Conversation from "./Conversation";
import FormulaireAvis from "./FormulaireAvis";
import { lireCoordonnees, lireDemande, lireMonAvis, marquerVue, STATUTS } from "../lire";

export const metadata: Metadata = { title: "Demande" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

// Une demande (C3, C4, C5) : le message, Accepter / Refuser pour le destinataire, et les coordonnées de l'autre,
// lues seulement après accord. Intrus, ou identifiant bricolé : « introuvable ».
export default function Page({ params, searchParams }: Props) {
  return (
    <CadreAppli actif="demandes">
      <Suspense fallback={<p role="status" className="text-[15px] text-sur-feuille-doux">Chargement de la demande…</p>}>
        <Detail params={params} searchParams={searchParams} />
      </Suspense>
    </CadreAppli>
  );
}

const CONFETTIS = Array.from({ length: 24 }, (_, i) => ({
  x: `${(i * 41) % 100}%`,
  delai: `${(i % 6) * 80}ms`,
  duree: `${1400 + ((i * 59) % 700)}ms`,
  tour: `${((i * 89) % 540) - 270}deg`,
  couleur: ["var(--color-citron)", "var(--color-3d-sauge)", "var(--color-feuille-accent)", "var(--color-3d-nacre)"][i % 4],
  forme: i % 3,
}));

async function Detail({ params, searchParams }: Props) {
  const [{ id }, recherche] = await Promise.all([params, searchParams]);
  const session = await lireSession();
  if (!session) redirect(`/connexion?suite=${encodeURIComponent(`/demandes/${id}`)}`);
  const lecture = await lireDemande(id);

  if (lecture.statut !== "ok") {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="titre-annonce">{lecture.statut === "erreur" ? "Demande" : "Demande introuvable"}</h1>
        {lecture.statut === "erreur" ? (
          <p role="alert" className="message-erreur">
            Impossible de charger la demande : vérifie ta connexion, puis recharge la page.
          </p>
        ) : (
          <p className="text-sur-feuille-doux">Elle n’existe pas, ou elle ne te concerne pas.</p>
        )}
        <Link href="/demandes" className="lien-feuille self-start">
          Mes demandes
        </Link>
      </div>
    );
  }

  const d = lecture.demande;
  await marquerVue(d);
  const categorie = (CATEGORIES.find((c) => c.id === d.categorie)?.id ?? "autre") as Categorie;
  // Règle d'or 1 : aucune requête vers les coordonnées avant l'accord
  const coordonnees = d.statut === "acceptee" ? await lireCoordonnees(d.autre) : null;
  // F1 : la conversation n'existe qu'après l'accord (la base refuse tout message avant)
  const [messages, monAvis] = d.statut === "acceptee" ? await Promise.all([lireConversation(d.id), lireMonAvis(d.id, session.id)]) : [null, null];
  // I1 : demande simulée (sur une annonce d'exemple) → étiquette « Exemple », et pas de lien vers un profil simulé
  const exemple = (await annoncesExemple(await creerClientServeur(), [d.annonce])).has(d.annonce);
  const acceptee = recherche.reponse === "acceptee";
  const envoyee = recherche.envoyee === "1";
  const erreur = typeof recherche.erreur === "string";
  // C6 : la demande ou des messages reçus viennent d'être marqués vus → le badge de l'en-tête s'éteint tout de suite
  const vientDEtreVu = d.nouvelle || Boolean(messages?.some((m) => m.expediteur !== session.id && !m.lu));

  return (
    <article className="fiche-demande apparition" data-type={d.type} data-univers={d.categorie}>
      {vientDEtreVu ? <ActualiserBadge /> : null}
      {acceptee || envoyee ? (
        <div aria-hidden="true" className="confettis">
          {CONFETTIS.map((c, i) => (
            <span key={i} data-forme={c.forme} style={{ "--x": c.x, "--delai": c.delai, "--duree": c.duree, "--tour": c.tour, "--couleur": c.couleur } as React.CSSProperties} />
          ))}
        </div>
      ) : null}

      <div className="demande-entete">
        <ObjetUnivers univers={categorie} taille="96px" className="demande-entete-objet" />
        <div className="flex min-w-0 flex-col gap-2">
          <p className="etiquette text-sur-feuille-doux">
            {d.recue ? "Demande reçue" : "Ta demande"}
            {exemple ? (
              <>
                {" "}
                <span className="pastille-exemple">Exemple</span>
              </>
            ) : null}
          </p>
          <h1 className="titre-annonce">{d.recue ? `${d.prenom_autre} veut te contacter` : `Ta demande à ${d.prenom_autre}`}</h1>
          <p className="text-[15px]">
            Pour l’annonce{" "}
            {d.statut_annonce === "ouverte" ? (
              <Link href={`/annonces/${d.annonce}`} className="lien-feuille">
                « {d.titre} »
              </Link>
            ) : (
              <span>« {d.titre} » (close)</span>
            )}
          </p>
        </div>
      </div>

      {envoyee ? (
        <p role="status" className="message-fete">
          <span aria-hidden="true">🚀</span> Demande envoyée ! {d.prenom_autre} va la recevoir.
        </p>
      ) : null}
      {acceptee ? (
        <p role="status" className="message-fete">
          <span aria-hidden="true">🤝</span> C’est validé ! Vous voyez maintenant vos coordonnées.
        </p>
      ) : null}
      {erreur ? (
        <p role="alert" className="message-erreur">
          La réponse n’a pas pu être enregistrée. Réessaie dans un instant.
        </p>
      ) : null}

      <figure className="bulle-message">
        <blockquote className="texte-annonce">{d.message}</blockquote>
        <figcaption className="text-[14px] text-sur-feuille-doux">
          {d.recue ? d.prenom_autre : "Toi"}, {ilYa(new Date(d.cree_le))}
        </figcaption>
      </figure>

      <p className="flex items-center gap-2">
        <span className="pastille-statut" data-statut={d.statut}>
          {STATUTS[d.statut]}
        </span>
      </p>

      {d.recue && d.statut === "en_attente" ? (
        <div className="flex flex-col gap-3">
          <p className="text-[15px] text-sur-feuille-doux">Si tu acceptes, {d.prenom_autre} verra ton email (et ton téléphone si tu l’as renseigné), et tu verras les siens.</p>
          <div className="flex flex-wrap gap-3">
            <form action={repondre}>
              <input type="hidden" name="demande" value={d.id} />
              <input type="hidden" name="reponse" value="acceptee" />
              <button type="submit" className="btn btn-citron">
                Accepter
              </button>
            </form>
            <form action={repondre}>
              <input type="hidden" name="demande" value={d.id} />
              <input type="hidden" name="reponse" value="refusee" />
              <button type="submit" className="btn btn-contour-feuille">
                Refuser
              </button>
            </form>
          </div>
        </div>
      ) : null}

      <section aria-labelledby="titre-coordonnees" className="carte-coordonnees" data-ouverte={Boolean(coordonnees)}>
        <h2 id="titre-coordonnees" className="titre-section-feuille">
          Coordonnées de {d.prenom_autre}
        </h2>
        {coordonnees ? (
          <dl className="liste-coordonnees">
            <div>
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${coordonnees.email}`} className="lien-feuille">
                  {coordonnees.email}
                </a>
              </dd>
            </div>
            <div>
              <dt>Téléphone</dt>
              <dd>
                {coordonnees.telephone ? (
                  <a href={`tel:${coordonnees.telephone}`} className="lien-feuille">
                    {afficherTelephone(coordonnees.telephone)}
                  </a>
                ) : (
                  <span className="text-sur-feuille-doux">Non renseigné</span>
                )}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="coordonnees-cachees">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
              <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
            </svg>
            {d.statut === "refusee" ? "Demande refusée : les coordonnées restent cachées." : d.recue ? "Visibles après ton accord." : `Visibles quand ${d.prenom_autre} aura accepté.`}
          </p>
        )}
      </section>

      {d.statut === "acceptee" ? (
        messages ? (
          <Conversation demande={d.id} moi={session.id} prenomAutre={d.prenom_autre} initiaux={messages} />
        ) : (
          <p role="alert" className="message-erreur">
            Impossible de charger la conversation : vérifie ta connexion, puis recharge la page.
          </p>
        )
      ) : null}

      {/* H1 : après l'accord, chacun peut noter l'autre, une seule fois */}
      {d.statut === "acceptee" ? (
        monAvis === "erreur" ? (
          <p role="alert" className="message-erreur">
            Impossible de charger ton avis : vérifie ta connexion, puis recharge la page.
          </p>
        ) : (
          <FormulaireAvis demande={d.id} prenomAutre={d.prenom_autre} action={laisserAvis} existant={monAvis} />
        )
      ) : null}

      <div className="flex flex-wrap gap-x-6">
        <Link href={d.recue ? "/demandes" : "/demandes?vue=envoyees"} className="lien-feuille">
          Mes demandes
        </Link>
        {!exemple ? (
          <Link href={`/profils/${d.autre}`} className="lien-feuille">
            Profil de {d.prenom_autre}
          </Link>
        ) : null}
      </div>
    </article>
  );
}
