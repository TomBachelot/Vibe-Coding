import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import CadreAppli from "../../components/CadreAppli";
import IconeCategorie from "../../components/IconeCategorie";
import { CATEGORIES, type Categorie } from "../../lib/annonces";
import { libelleCampus } from "../../lib/campus";
import { lireSession } from "../../lib/session";
import { afficherTelephone } from "../../lib/telephone";
import { enregistrerSuggestions, enregistrerTelephone, supprimerCompte } from "./actions";
import FormulaireTelephone from "./FormulaireTelephone";
import { lireMonProfil } from "./lire";
import { suisModerateur } from "../moderation/lire";

export const metadata: Metadata = { title: "Mon profil" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const STATUTS: Record<string, string> = { ouverte: "En ligne", pourvue: "Pourvue", masquee: "Masquée" };
const ERREURS: Record<string, string> = {
  confirmation: "Tape SUPPRIMER pour confirmer la suppression de ton compte.",
  suppression: "Ton compte n’a pas pu être supprimé. Réessaie dans un instant.",
  reseau: "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.",
};

// Mon profil (C1, C7) : mes coordonnées (montrées seulement après un accord), mes préférences, mes annonces,
// la déconnexion et la suppression du compte.
export default function Page({ searchParams }: Props) {
  return (
    <CadreAppli titre="Mon profil" sousTitre="Ce que tu partages, et quand. Tes coordonnées restent cachées jusqu’à ton accord." actif="profil">
      <Suspense fallback={<p role="status" className="text-[15px] text-sur-feuille-doux">Chargement de ton profil…</p>}>
        <Profil searchParams={searchParams} />
      </Suspense>
    </CadreAppli>
  );
}

async function Profil({ searchParams }: Props) {
  const session = await lireSession();
  if (!session) redirect(`/connexion?suite=${encodeURIComponent("/profil")}`);
  const recherche = await searchParams;
  const [profil, moderateur] = await Promise.all([lireMonProfil(session.id), suisModerateur()]);
  if (!profil) {
    return (
      <p role="alert" className="message-erreur">
        Impossible de charger ton profil : vérifie ta connexion, puis recharge la page.
      </p>
    );
  }
  const erreur = typeof recherche.erreur === "string" ? ERREURS[recherche.erreur] : undefined;

  return (
    <div className="grille-profil">
      <section aria-labelledby="titre-identite" className="carte-profil carte-identite apparition">
        <span aria-hidden="true" className="avatar avatar-geant">
          {[...session.prenom][0]?.toUpperCase()}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="titre-identite" className="titre-annonce text-[32px]">
            {session.prenom}
          </h2>
          <p className="identite-detail break-all">{profil.email}</p>
          {profil.telephone ? <p className="identite-detail">{afficherTelephone(profil.telephone)}</p> : null}
          <Link href={`/profils/${session.id}`} className="lien-feuille identite-lien">
            Voir mon profil public
          </Link>
        </div>
      </section>

      {/* F6 : l'accès à la modération, pour le seul modérateur */}
      {moderateur ? (
        <section aria-labelledby="titre-moderation" className="carte-profil apparition">
          <h2 id="titre-moderation" className="titre-section-feuille">
            Modération
          </h2>
          <p className="text-[15px]">Tu es le modérateur de Trokéo : les annonces signalées t’attendent ici.</p>
          <Link href="/moderation" className="btn btn-contour-feuille self-start">
            Ouvrir la modération
          </Link>
        </section>
      ) : null}

      <section aria-labelledby="titre-campus" className="carte-profil carte-campus apparition apparition-2">
        <h2 id="titre-campus" className="titre-section-feuille">
          Mon campus
        </h2>
        <p className="campus-actuel">{profil.campus ? libelleCampus(profil.campus) : "Pas encore choisi"}</p>
        <p className="text-sur-feuille-doux">Tu vois les annonces de ton campus ESP, et tes annonces y paraissent.</p>
        <Link href={`/campus?suite=${encodeURIComponent("/profil")}`} className="btn btn-contour-feuille self-start">
          {profil.campus ? "Changer de campus" : "Choisir mon campus"}
        </Link>
      </section>

      <section aria-labelledby="titre-competences" className="carte-profil apparition apparition-2">
        <h2 id="titre-competences" className="titre-section-feuille">
          Mes compétences
        </h2>
        {recherche.competences === "ok" ? (
          <p role="status" className="message-ok">
            Compétences enregistrées.
          </p>
        ) : null}
        {profil.competences.length ? (
          <ul className="liste-competences-profil" aria-label="Mes compétences">
            {profil.competences.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sur-feuille-doux">Aucune pour l’instant : ajoute ce que tu sais faire, depuis ton CV ou à la main.</p>
        )}
        <p className="text-sur-feuille-doux">Visibles sur ton profil public, avec ton prénom : jamais tes coordonnées.</p>
        <Link href="/profil/competences" className="btn btn-contour-feuille self-start">
          {profil.competences.length ? "Modifier mes compétences" : "Ajouter mes compétences"}
        </Link>
      </section>

      <section aria-labelledby="titre-coordonnees" className="carte-profil apparition apparition-2">
        <h2 id="titre-coordonnees" className="titre-section-feuille">
          Mes coordonnées
        </h2>
        <p className="encart-prive">Ton email et ton téléphone ne sont montrés qu’à une personne dont tu as accepté la demande, ou dont tu as fait accepter la tienne.</p>
        <FormulaireTelephone action={enregistrerTelephone} initial={profil.telephone ? afficherTelephone(profil.telephone) : ""} />
      </section>

      <section aria-labelledby="titre-suggestions" className="carte-profil carte-suggestions apparition apparition-2">
        <h2 id="titre-suggestions" className="titre-section-feuille">
          Suggestions
        </h2>
        <form action={enregistrerSuggestions} className="flex flex-col gap-3">
          <label className="interrupteur">
            <input type="checkbox" name="suggestions" value="oui" defaultChecked={profil.suggestions} />
            <span className="interrupteur-piste" aria-hidden="true" />
            <span>Apparaître dans les suggestions</span>
          </label>
          <p className="aide-champ">Quand quelqu’un cherche un talent que tu as, Trokéo peut lui suggérer ton prénom (jamais tes coordonnées).</p>
          <button type="submit" className="btn btn-contour-feuille self-start">
            Enregistrer
          </button>
          {recherche.preferences === "ok" ? (
            <p role="status" className="message-ok">
              Préférence enregistrée.
            </p>
          ) : null}
        </form>
      </section>

      <section aria-labelledby="titre-annonces" className="carte-profil carte-large apparition apparition-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titre-annonces" className="titre-section-feuille">
            Mes annonces
          </h2>
          <Link href="/annonces/publier" className="btn btn-citron">
            Publier une annonce
          </Link>
        </div>
        {recherche.annonce === "supprimee" ? (
          <p role="status" className="message-ok">
            Annonce supprimée.
          </p>
        ) : null}
        {profil.annonces.length === 0 ? (
          <p className="text-sur-feuille-doux">Tu n’as encore rien publié.</p>
        ) : (
          <ul className="liste-demandes">
            {profil.annonces.map((a) => (
              <li key={a.id}>
                <article className="ligne-demande" data-statut={a.statut}>
                  <span className="vignette-ronde" data-univers={a.categorie} aria-hidden="true">
                    <IconeCategorie categorie={(CATEGORIES.find((c) => c.id === a.categorie)?.id ?? "autre") as Categorie} taille={24} />
                  </span>
                  <h3 className="titre-ligne min-w-0 flex-1">
                    <Link href={`/annonces/${a.id}`} className="lien-carte">
                      {a.titre}
                    </Link>
                  </h3>
                  {a.exemple ? <span className="pastille-exemple">Exemple</span> : null}
                  <span className="pastille-statut" data-statut={a.statut}>
                    {STATUTS[a.statut] ?? a.statut}
                  </span>
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="titre-compte" id="supprimer" className="carte-profil carte-large apparition apparition-3">
        <h2 id="titre-compte" className="titre-section-feuille">
          Mon compte
        </h2>
        <form method="post" action="/auth/deconnexion">
          <button type="submit" className="btn btn-contour-feuille">
            Se déconnecter
          </button>
        </form>
        {erreur ? (
          <p role="alert" className="message-erreur">
            {erreur}
          </p>
        ) : null}
        <details className="zone-suppression" open={Boolean(erreur)}>
          <summary className="lien-feuille">Supprimer mon compte</summary>
          <form action={supprimerCompte} className="flex flex-col gap-3 pt-3">
            <p className="text-[15px]">Ton profil, tes coordonnées, tes annonces et tes demandes seront effacés pour de bon. Tu ne pourras plus te reconnecter.</p>
            <div className="champ-bloc">
              <label htmlFor="confirmation" className="libelle">
                Tape SUPPRIMER pour confirmer
              </label>
              <input id="confirmation" name="confirmation" type="text" autoComplete="off" autoCapitalize="characters" className="champ" />
            </div>
            <button type="submit" className="btn btn-danger self-start">
              Supprimer mon compte
            </button>
          </form>
        </details>
      </section>
    </div>
  );
}
