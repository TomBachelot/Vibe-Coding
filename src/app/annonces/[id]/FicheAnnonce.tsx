import Link from "next/link";
import { ViewTransition } from "react";
import IconeCategorie from "../../../components/IconeCategorie";
import Objets3D from "../../../components/Objets3D";
import { OBJET_DE_CATEGORIE } from "../../../components/objets-noms";
import { CATEGORIES, TYPES_ANNONCE } from "../../../lib/annonces";
import { lireSession } from "../../../lib/session";
import { basculerStatut, demanderContact, supprimerAnnonce } from "./actions";
import FormulaireContact from "./FormulaireContact";
import { lireAnnonce, lireMaDemande, type Annonce } from "./lire";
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
        <Objets3D objets={[{ nom: "piece", x: 0, y: 0, taille: 0.7 }]} className="fiche-vide-objet">
          <IconeCategorie categorie="autre" taille={72} />
        </Objets3D>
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
  const maDemande = session && !auteur ? await lireMaDemande(a.id, session.id) : null;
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

      {recherche.modifiee === "1" ? (
        <p role="status" className="message-ok fiche-fete">
          Modifications enregistrées.
        </p>
      ) : null}

      <ViewTransition name={`annonce-${a.id}`} share="morph" default="none">
        <div className="heros-fiche" data-univers={categorie?.id ?? "autre"}>
          <p className="pastilles-univers">
            <span className="pastille-univers">{type?.libelle}</span>
            <span className="sr-only">{" · "}</span>
            <span className="pastille-univers pastille-univers-claire">{a.univers || categorie?.libelle}</span>
            {a.campus ? (
              <>
                <span className="sr-only">{" · "}</span>
                <span className="pastille-univers pastille-univers-claire">Campus de {libelleCampus(a.campus)}</span>
              </>
            ) : null}
            {a.exemple ? (
              <>
                <span className="sr-only">{" · "}</span>
                <span className="pastille-univers pastille-exemple">Exemple</span>
              </>
            ) : null}
          </p>
          <Objets3D objets={[{ nom: categorie ? OBJET_DE_CATEGORIE[categorie.id] : "piece", x: 0, y: -0.02, taille: 0.66 }]} className="heros-fiche-objet">
            <IconeCategorie categorie={categorie?.id ?? "autre"} taille={110} className="icone-heros" />
          </Objets3D>
        </div>
      </ViewTransition>

      <div className="fiche-corps">
        {ETATS[a.statut] ? <p className="message-ok">{ETATS[a.statut]}</p> : null}
        <h1 className="titre-annonce">{a.titre}</h1>
        <p className="texte-annonce">{a.description}</p>
        <div className="auteur-fiche">
          <span aria-hidden="true" className="avatar avatar-grand">
            {[...prenom][0]?.toUpperCase()}
          </span>
          <p>{`Publiée par ${prenom} le ${date.format(new Date(a.cree_le))}`}</p>
        </div>
        {/* Ancre « #contact » : l'aperçu de la liste (deux volets) y mène directement */}
        {a.exemple && !auteur ? <p className="encart-prive">Annonce d’exemple : elle montre à quoi ressemble Trokéo, personne n’y répondra.</p> : null}
        <div id="contact" className="ancre-contact">
          <Actions annonce={a} prenom={prenom} connecte={Boolean(session)} auteur={auteur} maDemande={maDemande} erreur={typeof recherche.erreur === "string" ? recherche.erreur : undefined} />
        </div>
        <Link href="/annonces" className="lien-feuille self-start">
          Toutes les annonces
        </Link>
      </div>
    </article>
  );
}

const ERREURS: Record<string, string> = {
  limite: "Tu as déjà 10 annonces ouvertes : clos-en une avant d’en rouvrir une autre.",
  statut: "Le statut n’a pas pu changer. Réessaie dans un instant.",
  suppression: "L’annonce n’a pas pu être supprimée. Réessaie dans un instant.",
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
