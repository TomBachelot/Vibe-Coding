import Link from "next/link";
import { ViewTransition } from "react";
import ObjetUnivers from "../../../components/ObjetUnivers";
import { CATEGORIES, TYPES_ANNONCE } from "../../../lib/annonces";
import { lireSession } from "../../../lib/session";
import { basculerStatut, demanderContact, supprimerAnnonce } from "./actions";
import FormulaireContact from "./FormulaireContact";
import { lireAnnonce, lireMaDemande, lireMonSignalement, lirePhoto, ouvrirMonInvitation, type Annonce } from "./lire";
import { deposerPhoto, retirerPhoto } from "./photo";
import PhotoAnnonce from "./PhotoAnnonce";
import Signaler from "./Signaler";
import { signalerAnnonce } from "./signaler";
import Suggestions from "./Suggestions";
import ActualiserBadge from "../../../components/ActualiserBadge";
import { chercherSuggestions, inviterPersonne } from "./suggestions";
import { libelleCampus } from "../../../lib/campus";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const date = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

const ETATS: Record<string, string> = {
  pourvue: "Annonce pourvue : elle n’apparaît plus dans la liste.",
  masquee: "Annonce masquée en attente de modération : elle n’apparaît plus dans la liste.",
};

// Confettis de la publication : positions, délais et couleurs fixes (le rendu est le même à chaque fois)
const COULEURS = ["var(--color-citron)", "var(--color-3d-sauge)", "var(--color-feuille-accent)", "var(--color-3d-nacre)"];
const CONFETTIS = Array.from({ length: 28 }, (_, i) => ({
  x: `${(i * 37) % 100}%`,
  delai: `${(i % 7) * 70}ms`,
  duree: `${1400 + ((i * 53) % 700)}ms`,
  tour: `${((i * 97) % 540) - 270}deg`,
  couleur: COULEURS[i % COULEURS.length],
  forme: i % 3,
}));

// Fiche d'une annonce (B2, complétée en B3 à la même adresse). Tout le texte est affiché par React, donc échappé :
// un titre « <script> » s'affiche comme du texte.
export default async function FicheAnnonce({ params, searchParams }: Props) {
  const [{ id }, recherche] = await Promise.all([params, searchParams]);
  const lecture = await lireAnnonce(id);

  if (lecture.statut !== "ok") {
    const erreur = lecture.statut === "erreur";
    return (
      <div className="fiche-vide">
        <ObjetUnivers univers="autre" taille="140px" className="etat-vide-piece" />
        <div className="flex flex-col gap-4">
          <h1 className="titre-annonce">{erreur ? "Annonce" : "Annonce introuvable"}</h1>
          {erreur ? (
            <p role="alert" className="message-erreur">
              Impossible de charger l’annonce : vérifie ta connexion, puis recharge la page.
            </p>
          ) : (
            <p className="text-base text-sur-feuille-doux">Elle a peut-être été close ou supprimée, ou l’adresse est incomplète.</p>
          )}
          <Link href="/" className="lien-feuille self-start">
            Retour à l’accueil
          </Link>
        </div>
      </div>
    );
  }

  const a = lecture.annonce;
  const session = await lireSession();
  const auteur = session?.id === a.auteur;
  const [[maDemande, dejaSignale, invite], photo] = await Promise.all([
    session && !auteur ? Promise.all([lireMaDemande(a.id, session.id), lireMonSignalement(a.id), ouvrirMonInvitation(a.id, session.id)]) : Promise.resolve([null, false, false] as const),
    lirePhoto(a.id),
  ]);
  const type = TYPES_ANNONCE.find((t) => t.id === a.type);
  const categorie = CATEGORIES.find((c) => c.id === a.categorie);
  const publiee = recherche.publiee === "1";
  const prenom = a.profils?.prenom ?? "Un élève";

  return (
    <article className="fiche-annonce apparition" data-type={a.type} data-univers={categorie?.id ?? "autre"}>
      {publiee ? (
        <div aria-hidden="true" className="confettis">
          {CONFETTIS.map((c, i) => (
            <span
              key={i}
              data-forme={c.forme}
              style={{ "--x": c.x, "--delai": c.delai, "--duree": c.duree, "--tour": c.tour, "--couleur": c.couleur } as React.CSSProperties}
            />
          ))}
        </div>
      ) : null}

      {publiee ? (
        <p role="status" className="message-fete fiche-fete">
          <span aria-hidden="true">🎉</span> Annonce publiée ! Elle est en ligne, visible par tout le campus.
        </p>
      ) : null}

      {recherche.photo === "ok" || recherche.photo === "retiree" ? (
        <p role="status" className="message-ok fiche-fete">
          {recherche.photo === "ok" ? "Photo ajoutée, sans sa position GPS ni ses autres informations cachées." : "Photo retirée."}
        </p>
      ) : null}

      {recherche.modifiee === "1" ? (
        <p role="status" className="message-ok fiche-fete">
          Modifications enregistrées.
        </p>
      ) : null}

      {/* Retour à la liste du campus de l'annonce (12/12) : un visiteur retrouve « son » campus, pas le choix des campus */}
      <Link href={session || !a.campus ? "/annonces" : `/annonces?campus=${a.campus}`} className="fiche-retour lien-feuille">
        <span aria-hidden="true">←</span> {a.campus ? `Annonces de ${libelleCampus(a.campus)}` : "Toutes les annonces"}
      </Link>

      {/* Fiche éditoriale (12/12, ton choix) : la colonne de lecture (univers, titre, qui et quand, description), et à
          côté l'encart de l'auteur avec la demande de contact (dessous sur téléphone) */}
      <div className="fiche-grille">
        <div className="fiche-principale">
          <ViewTransition name={`annonce-${a.id}`} share="morph" default="none">
            <p className="pastilles-univers fiche-surtitre" data-univers={categorie?.id ?? "autre"}>
              <ObjetUnivers univers={categorie?.id ?? "autre"} taille="44px" className="fiche-surtitre-objet" />
              <span>{type?.libelle}</span>
              {" · "}
              <span>{a.univers || categorie?.libelle}</span>
              {a.exemple ? (
                <>
                  {" · "}
                  <span className="pastille-exemple">Exemple</span>
                </>
              ) : null}
            </p>
          </ViewTransition>
          {ETATS[a.statut] ? <p className="message-ok">{ETATS[a.statut]}</p> : null}
          <h1 className="titre-annonce fiche-titre">{a.titre}</h1>
          <p className="fiche-qui">
            {`Publiée par ${prenom} le ${date.format(new Date(a.cree_le))}`}
            {a.campus ? ` · Campus de ${libelleCampus(a.campus)}` : ""}
          </p>
          {photo ? (
            <figure className="fiche-photo">
              {/* La photo passe par notre serveur, avec la session de la personne : la base décide si elle la voit */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/annonces/${a.id}/photo?v=${encodeURIComponent(photo.split("/")[1] ?? "")}`} alt={`Photo de l’annonce « ${a.titre} »`} loading="lazy" decoding="async" />
            </figure>
          ) : null}
          <p className="texte-annonce fiche-texte">{a.description}</p>
          {a.exemple && !auteur ? <p className="encart-prive">Annonce d’exemple : elle montre à quoi ressemble Trokéo, personne n’y répondra.</p> : null}
        </div>

        {/* Ancre « #contact » : l'aperçu de la liste y mène directement */}
        <aside id="contact" className="fiche-encart ancre-contact" aria-label={`Contacter ${prenom}`}>
          <div className="fiche-auteur">
            <span aria-hidden="true" className="avatar avatar-grand">
              {[...prenom][0]?.toUpperCase()}
            </span>
            <p>
              <strong>{prenom}</strong>
              <span>{type?.id === "cherche" ? "cherche de l’aide" : "propose son talent"}</span>
            </p>
          </div>
          {!a.exemple ? (
            <Link href={`/profils/${a.auteur}`} className="lien-feuille fiche-profil">
              {auteur ? "Voir mon profil public" : `Compétences et avis de ${prenom}`}
            </Link>
          ) : null}
          {invite === "nouvelle" ? <ActualiserBadge /> : null}
          {invite ? <p className="encart-prive">{prenom} t’invite à répondre à cette annonce : si elle t’intéresse, demande le contact.</p> : null}
          <Actions annonce={a} prenom={prenom} connecte={Boolean(session)} auteur={auteur} maDemande={maDemande} erreur={typeof recherche.erreur === "string" ? recherche.erreur : undefined} />
          {/* F4 : un compte connecté signale une annonce ouverte qui n'est pas la sienne, une seule fois */}
          {session && !auteur && a.statut === "ouverte" ? <Signaler action={signalerAnnonce} annonce={a.id} deja={dejaSignale} /> : null}
        </aside>
      </div>

      {/* G2-G6 : pour l'auteur, la photo de l'annonce et, sur un besoin ouvert, les personnes à inviter */}
      {auteur && a.statut !== "masquee" ? (
        <div className="fiche-outils">
          {a.type === "cherche" && a.statut === "ouverte" ? <Suggestions annonce={a.id} chercher={chercherSuggestions} inviter={inviterPersonne} /> : null}
          <PhotoAnnonce annonce={a.id} aPhoto={Boolean(photo)} deposer={deposerPhoto} retirer={retirerPhoto} />
        </div>
      ) : null}
    </article>
  );
}

const ERREURS: Record<string, string> = {
  limite: "Tu as déjà 10 annonces ouvertes : clos-en une avant d’en rouvrir une autre.",
  doublon: "Tu as déjà une annonce ouverte avec ce titre ou cette description : clos-la avant de rouvrir celle-ci.",
  statut: "Le statut n’a pas pu changer. Réessaie dans un instant.",
  suppression: "L’annonce n’a pas pu être supprimée. Réessaie dans un instant.",
  photo: "La photo n’a pas pu être retirée. Réessaie dans un instant.",
  reseau: "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.",
};
const STATUTS_DEMANDE: Record<string, string> = {
  en_attente: "Demande envoyée : en attente de réponse",
  acceptee: "Demande acceptée : les coordonnées sont visibles",
  refusee: "Demande refusée",
};

// Ce que la personne peut faire selon qui elle est : visiteur (connexion d'abord), auteur (modifier, clore,
// rouvrir, supprimer), ou autre compte (demander le contact, une seule fois). La base vérifie tout elle-même.
function Actions({ annonce: a, prenom, connecte, auteur, maDemande, erreur }: { annonce: Annonce; prenom: string; connecte: boolean; auteur: boolean; maDemande: { id: string; statut: string } | null; erreur?: string }) {
  const alerte = erreur && ERREURS[erreur] ? (
    <p role="alert" className="message-erreur">
      {ERREURS[erreur]}
    </p>
  ) : null;

  if (!connecte) {
    return (
      <div className="actions-fiche">
        <Link href={`/connexion?suite=${encodeURIComponent(`/annonces/${a.id}`)}`} className="btn btn-citron">
          Demander le contact
        </Link>
        <p className="text-[14px] text-sur-feuille-doux">Connecte-toi d’abord : c’est réservé aux élèves de l’école.</p>
      </div>
    );
  }

  if (auteur) {
    const ouverte = a.statut === "ouverte";
    return (
      <div className="actions-fiche">
        {alerte}
        <p className="etiquette text-sur-feuille-doux">C’est ton annonce</p>
        <div className="flex flex-wrap gap-3">
          {a.statut !== "masquee" ? (
            <Link href={`/annonces/${a.id}/modifier`} className="btn btn-contour-feuille">
              Modifier
            </Link>
          ) : null}
          {a.statut !== "masquee" ? (
            <form action={basculerStatut}>
              <input type="hidden" name="annonce" value={a.id} />
              <input type="hidden" name="statut" value={ouverte ? "pourvue" : "ouverte"} />
              <button type="submit" className="btn btn-contour-feuille">
                {ouverte ? "Marquer comme pourvue" : "Rouvrir l’annonce"}
              </button>
            </form>
          ) : null}
          <Link href="/demandes" className="btn btn-contour-feuille">
            Demandes reçues
          </Link>
        </div>
        <details className="zone-suppression">
          <summary className="lien-feuille">Supprimer l’annonce</summary>
          <form action={supprimerAnnonce} className="flex flex-col gap-3 pt-3">
            <p className="text-[15px]">L’annonce et ses demandes seront effacées pour de bon.</p>
            <input type="hidden" name="annonce" value={a.id} />
            <button type="submit" className="btn btn-danger">
              Oui, supprimer définitivement
            </button>
          </form>
        </details>
      </div>
    );
  }

  if (maDemande) {
    return (
      <div className="actions-fiche">
        <p className="message-ok">{STATUTS_DEMANDE[maDemande.statut] ?? "Demande envoyée"}</p>
        <Link href={`/demandes/${maDemande.id}`} className="btn btn-contour-feuille self-start">
          Voir ma demande
        </Link>
      </div>
    );
  }

  if (a.statut !== "ouverte") return null;
  return <FormulaireContact action={demanderContact} annonce={a.id} prenom={prenom} />;
}
