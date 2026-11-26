import Link from "next/link";
import { redirect } from "next/navigation";
import CarteCampus from "../../components/CarteCampus";
import ObjetUnivers from "../../components/ObjetUnivers";
import { CATEGORIES, TYPES_ANNONCE } from "../../lib/annonces";
import { CAMPUS, libelleCampus, lireCampus, type Campus } from "../../lib/campus";
import { adresseFiltres, lireFiltres, type Filtres } from "../../lib/filtres";
import { lireMonCampus } from "../../lib/mon-campus";
import { lireSession } from "../../lib/session";
import { ilYa } from "../../lib/temps";
import DeuxVolets from "./DeuxVolets";
import { lireAnnonces, lireUniversLibres } from "./lire-liste";

type Recherche = Promise<Record<string, string | string[] | undefined>>;

// Liste des annonces ouvertes (B3), visible sans compte, avec ses filtres (B4). Tout le texte passe par React,
// donc il est échappé : un titre « <script> » s'affiche comme du texte.
// Campus (05/11) : un compte ne voit que son campus (règle de la base) ; un visiteur choisit d'abord le campus à
// regarder (?campus=), et un compte sans campus le choisit avant de voir la liste.
// Mise en page (26/11, ton choix) : sur ordinateur, trois colonnes façon Mail d'Apple qui tiennent dans l'écran
// sans défilement de la page — à gauche le campus et les filtres, au milieu la liste (qui défile seule), à droite
// l'aperçu ; sur téléphone, les mêmes éléments l'un sous l'autre.
export default async function ListeAnnonces({ searchParams }: { searchParams: Recherche }) {
  const recherche = await searchParams;
  const lus = lireFiltres(recherche);
  const session = await lireSession();
  let campus: Campus | null = null;
  if (session) {
    const mien = await lireMonCampus();
    if (mien.statut === "aucun") redirect(`/campus?suite=${encodeURIComponent(adresseFiltres(lus))}`);
    if (mien.statut === "ok") campus = mien.campus;
  } else {
    campus = lireCampus(recherche.campus);
    if (!campus) return <ChoixCampusVisiteur />;
  }
  // Un visiteur garde son campus dans l'adresse des filtres ; pour un compte, la base filtre déjà
  const filtres: Filtres = session ? lus : { ...lus, campus };
  const [lecture, libres] = await Promise.all([lireAnnonces({ ...lus, campus }), lireUniversLibres(campus)]);
  const filtre = Boolean(filtres.type || filtres.categorie || filtres.univers);
  const nombre = lecture.statut === "ok" ? lecture.annonces.length : 0;
  const resume = `${nombre} annonce${nombre > 1 ? "s" : ""}${filtre ? " pour ces filtres" : " en ce moment"}`;

  return (
    <div className="liste-annonces">
      <aside className="volet-filtres" aria-label="Campus et filtres">
        {campus ? (
          <div className="campus-actuel" data-campus={campus}>
            <p className="volet-titre">{session ? "Ton campus" : "Campus"}</p>
            <p className="campus-actuel-nom">
              <span aria-hidden="true" className="point-campus" />
              <span>
                <span className="sr-only">Campus de </span>
                {libelleCampus(campus)}
              </span>
            </p>
            {/* Un compte voit toujours son campus, choisi à l'inscription (rien à choisir ici) ; un visiteur en change */}
            {session ? null : (
              <Link href="/annonces" className="lien-changer">
                Changer <span className="sr-only">de campus</span>
                <span aria-hidden="true">→</span>
              </Link>
            )}
          </div>
        ) : null}
        <BarreFiltres filtres={filtres} libres={libres} />
      </aside>

      {lecture.statut === "erreur" ? (
        <div role="alert" className="message-erreur liste-message">
          <span>
            Impossible de charger les annonces : vérifie ta connexion, puis{" "}
            <Link href={adresseFiltres(filtres)} className="lien-feuille">
              réessaie
            </Link>
            .
          </span>
        </div>
      ) : nombre === 0 ? (
        <EtatVide filtre={filtre} toutes={adresseFiltres({ type: null, categorie: null, univers: null, campus: filtres.campus })} campus={libelleCampus(campus)} />
      ) : (
        <DeuxVolets
          resume={resume}
          annonces={(lecture.statut === "ok" ? lecture.annonces : []).map((a) => ({
            id: a.id,
            type: a.type,
            categorie: a.categorie,
            titre: a.titre,
            description: a.description,
            prenom: a.profils?.prenom ?? "Un élève",
            quand: ilYa(new Date(a.cree_le)),
            exemple: Boolean(a.exemple),
            univers: a.univers ?? null,
          }))}
        />
      )}
    </div>
  );
}

// Filtres : le type dans un contrôle segmenté (façon Apple), puis les univers avec leur objet 3D
function BarreFiltres({ filtres, libres }: { filtres: Filtres; libres: string[] }) {
  return (
    <nav aria-label="Filtrer les annonces" className="filtres">
      <div className="segments" role="group" aria-label="Type">
        <Link href={adresseFiltres({ ...filtres, type: null })} aria-current={!filtres.type ? "true" : undefined} className="segment" scroll={false}>
          Tout
        </Link>
        {TYPES_ANNONCE.map((t) => (
          <Link key={t.id} href={adresseFiltres({ ...filtres, type: t.id })} aria-current={filtres.type === t.id ? "true" : undefined} className="segment" scroll={false}>
            {t.libelle}
          </Link>
        ))}
      </div>
      <p aria-hidden="true" className="volet-titre filtres-titre-univers">
        Univers
      </p>
      <div className="filtres-univers filtres-defilants" role="group" aria-label="Catégorie">
        <Link href={adresseFiltres({ ...filtres, categorie: null, univers: null })} aria-current={!filtres.categorie ? "true" : undefined} className="filtre-univers" scroll={false}>
          <span aria-hidden="true" className="filtre-univers-tous">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <rect x="3" y="3" width="8" height="8" rx="2.5" />
              <rect x="13" y="3" width="8" height="8" rx="2.5" />
              <rect x="3" y="13" width="8" height="8" rx="2.5" />
              <rect x="13" y="13" width="8" height="8" rx="2.5" />
            </svg>
          </span>
          Toutes
        </Link>
        {CATEGORIES.map((c) => (
          <Link
            key={c.id}
            href={adresseFiltres({ ...filtres, categorie: c.id, univers: null })}
            aria-current={filtres.categorie === c.id && !filtres.univers ? "true" : undefined}
            className="filtre-univers"
            scroll={false}
          >
            <ObjetUnivers univers={c.id} taille="32px" className="filtre-univers-objet" />
            {c.libelle}
          </Link>
        ))}
        {/* Univers libres (26/11) créés par les étudiants du campus, les plus utilisés d'abord */}
        {libres.map((u) => (
          <Link
            key={`u-${u}`}
            href={adresseFiltres({ ...filtres, categorie: "autre", univers: u })}
            aria-current={filtres.univers === u ? "true" : undefined}
            className="filtre-univers"
            scroll={false}
          >
            <span aria-hidden="true" className="pastille-point filtre-univers-point" data-univers="autre" />
            {u}
          </Link>
        ))}
      </div>
    </nav>
  );
}

// Visiteur sans campus choisi : les 6 campus ESP, puis la liste du campus choisi (adresse partageable)
function ChoixCampusVisiteur() {
  return (
    <section aria-labelledby="titre-choix-campus" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 id="titre-choix-campus" className="titre-section-appli">
          Quel campus ?
        </h2>
        <p className="text-sur-feuille-doux">
          Trokéo relie les étudiants de l’ESP d’un même campus. Choisis-en un pour voir ses annonces ; avec ton compte, tu arrives directement sur le tien.
        </p>
      </div>
      <ul className="choix-campus" aria-label="Campus de l’ESP">
        {CAMPUS.map((c, i) => (
          <li key={c.id}>
            <Link href={`/annonces?campus=${c.id}`} className="tuile-campus" data-rang={i}>
              <CarteCampus campus={c.id} libelle={c.libelle} action="Voir les annonces" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Aucune annonce : la pièce de troc posée telle quelle (une image, sans cadre), un titre, une action
function EtatVide({ filtre, toutes, campus }: { filtre: boolean; toutes: string; campus: string }) {
  return (
    <div className="etat-vide liste-message">
      <ObjetUnivers univers="autre" taille="140px" className="etat-vide-piece" />
      <div className="flex flex-col items-center gap-3 text-center">
        <h2 className="etat-vide-titre">{filtre ? "Rien pour ces filtres" : campus ? `Le campus de ${campus} est encore calme` : "Le campus est encore calme"}</h2>
        <p className="etat-vide-texte">{filtre ? "Essaie une autre catégorie, ou regarde tout ce qui est en ligne." : "Sois la première personne à proposer un talent ou à demander un coup de main."}</p>
        <Link href={filtre ? toutes : "/annonces/publier"} className="btn btn-citron mt-2">
          {filtre ? "Voir toutes les annonces" : "Publier la première annonce"}
        </Link>
      </div>
    </div>
  );
}
