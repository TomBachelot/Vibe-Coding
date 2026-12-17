import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import CadreAppli from "../../../components/CadreAppli";
import ObjetUnivers from "../../../components/ObjetUnivers";
import { LIBELLES_NOTE, moyenne, NOTES, profilDExemple, type AvisPublic } from "../../../lib/avis";
import { lireSession } from "../../../lib/session";
import { creerClientServeur } from "../../../lib/supabase/serveur";
import { ilYa } from "../../../lib/temps";

export const metadata: Metadata = { title: "Profil", robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

const mois = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "Europe/Paris" });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Profil = { prenom: string; competences: string[]; cree_le: string };
type Lecture = { statut: "ok"; profil: Profil; avis: AvisPublic[] } | { statut: "introuvable" } | { statut: "erreur" };

// Profil public (H2) : prénom, compétences validées et avis reçus, lisibles par tous (fiche). Jamais une
// coordonnée : la table des profils n'en contient pas, et les avis passent par avis_publics (note, commentaire,
// prénom de l'auteur, date).
async function lireProfilPublic(id: string): Promise<Lecture> {
  if (!UUID.test(id)) return { statut: "introuvable" };
  try {
    const supabase = await creerClientServeur();
    const [p, a] = await Promise.all([supabase.from("profils").select("prenom, competences, cree_le").eq("id", id).maybeSingle(), supabase.rpc("avis_publics", { profil: id })]);
    if (p.error) return { statut: "erreur" };
    if (!p.data) return { statut: "introuvable" };
    return { statut: "ok", profil: p.data as Profil, avis: a.error ? [] : ((a.data as AvisPublic[] | null) ?? []) };
  } catch {
    return { statut: "erreur" };
  }
}

export default function Page({ params }: Props) {
  return (
    <CadreAppli>
      <Suspense fallback={<p role="status" className="text-[15px] text-sur-feuille-doux">Chargement du profil…</p>}>
        <ProfilPublic params={params} />
      </Suspense>
    </CadreAppli>
  );
}

function Etoiles({ note, taille = 18 }: { note: number; taille?: number }) {
  return (
    <span className="etoiles" role="img" aria-label={`${note} sur 5`}>
      {NOTES.map((n) => (
        <svg key={n} width={taille} height={taille} viewBox="0 0 24 24" aria-hidden="true" data-pleine={n <= Math.round(note)}>
          <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
        </svg>
      ))}
    </span>
  );
}

async function ProfilPublic({ params }: Props) {
  const { id } = await params;
  const [lecture, session] = await Promise.all([lireProfilPublic(id), lireSession()]);

  if (lecture.statut !== "ok") {
    return (
      <div className="fiche-vide">
        <ObjetUnivers univers="autre" taille="140px" className="etat-vide-piece" />
        <div className="flex flex-col gap-4">
          <h1 className="titre-annonce">{lecture.statut === "erreur" ? "Profil" : "Profil introuvable"}</h1>
          {lecture.statut === "erreur" ? (
            <p role="alert" className="message-erreur">
              Impossible de charger ce profil : vérifie ta connexion, puis recharge la page.
            </p>
          ) : (
            <p className="text-sur-feuille-doux">Ce compte n’existe pas ou a été supprimé.</p>
          )}
          <Link href="/annonces" className="lien-feuille self-start">
            Voir les annonces
          </Link>
        </div>
      </div>
    );
  }

  const { profil, avis } = lecture;
  const m = moyenne(avis);
  const moi = session?.id === id;
  const exemple = profilDExemple(avis);

  return (
    <article className="profil-public apparition">
      <header className="profil-public-tete">
        <span aria-hidden="true" className="avatar avatar-geant">
          {[...profil.prenom][0]?.toUpperCase()}
        </span>
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="titre-annonce profil-public-nom">{profil.prenom}</h1>
          {exemple ? <span className="pastille-exemple self-start">Profil d’exemple</span> : null}
          <p className="text-sur-feuille-doux">
            {moi ? "Ton profil public, tel que les autres élèves le voient." : "Élève de l’ESP"} · sur Trokéo depuis {mois.format(new Date(profil.cree_le))}
          </p>
          {m ? (
            <p className="profil-public-note">
              <Etoiles note={Number(m.replace(",", "."))} taille={22} />
              <span>
                {m} / 5 · {avis.length} avis
              </span>
            </p>
          ) : null}
        </div>
      </header>

      <section aria-labelledby="titre-competences-publiques" className="profil-public-partie">
        <h2 id="titre-competences-publiques" className="volet-titre">
          Compétences
        </h2>
        {profil.competences.length ? (
          <ul className="liste-competences-profil" aria-label={`Compétences de ${profil.prenom}`}>
            {profil.competences.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sur-feuille-doux">{moi ? "Tu n’as pas encore ajouté de compétences." : `${profil.prenom} n’a pas encore ajouté de compétences.`}</p>
        )}
        {moi ? (
          <Link href="/profil/competences" className="lien-feuille self-start">
            Modifier mes compétences
          </Link>
        ) : null}
      </section>

      <section aria-labelledby="titre-avis-publics" className="profil-public-partie">
        <h2 id="titre-avis-publics" className="volet-titre">
          Avis reçus
        </h2>
        {avis.length ? (
          <ul className="liste-avis" aria-label={`Avis reçus par ${profil.prenom}`}>
            {avis.map((a, i) => (
              <li key={`${a.cree_le}-${i}`} className="carte-avis">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Etoiles note={a.note} />
                  <span className="text-[14px] font-semibold">{LIBELLES_NOTE[a.note]}</span>
                  {a.exemple ? <span className="pastille-exemple">Exemple</span> : null}
                </div>
                {a.commentaire ? <p className="carte-avis-texte">« {a.commentaire} »</p> : null}
                <p className="text-[14px] text-sur-feuille-doux">
                  {a.prenom_auteur}, {ilYa(new Date(a.cree_le))}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sur-feuille-doux">Pas encore d’avis : ils arrivent après un échange accepté sur Trokéo.</p>
        )}
      </section>

      <p className="encart-prive">Sur un profil public : le prénom, les compétences et les avis, jamais l’email ni le téléphone.</p>
    </article>
  );
}
