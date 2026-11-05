import Link from "next/link";
import { redirect } from "next/navigation";
import { ViewTransition } from "react";
import CarteUnivers from "../../components/CarteUnivers";
import IconeCategorie from "../../components/IconeCategorie";
import Objets3D from "../../components/Objets3D";
import { CATEGORIES, TYPES_ANNONCE } from "../../lib/annonces";
import { CAMPUS, libelleCampus, lireCampus, type Campus } from "../../lib/campus";
import { adresseFiltres, lireFiltres, type Filtres } from "../../lib/filtres";
import { lireMonCampus } from "../../lib/mon-campus";
import { lireSession } from "../../lib/session";
import { ilYa } from "../../lib/temps";
import { lireAnnonces } from "./lire-liste";

type Recherche = Promise<Record<string, string | string[] | undefined>>;

// Liste des annonces ouvertes (B3), visible sans compte, avec ses filtres (B4). Tout le texte passe par React,
// donc il est échappé : un titre « <script> » s'affiche comme du texte.
// Campus (05/11) : un compte ne voit que son campus (règle de la base) ; un visiteur choisit d'abord le campus à
// regarder (?campus=), et un compte sans campus le choisit avant de voir la liste.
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
  const lecture = await lireAnnonces({ ...lus, campus });
  const filtre = Boolean(filtres.type || filtres.categorie);

  return (
    <div className="flex flex-col gap-8">
      {campus ? (
        <p className="bandeau-campus">
          <span aria-hidden="true" className="point-campus" />
          <span>
            Campus de <strong>{libelleCampus(campus)}</strong>
          </span>
          {/* Un compte voit toujours son campus, choisi à l'inscription (rien à choisir ici) ; un visiteur en change */}
          {session ? null : (
            <Link href="/annonces" className="lien-feuille">
              Changer <span className="sr-only">de campus</span>
            </Link>
          )}
        </p>
      ) : null}
      <BarreFiltres filtres={filtres} />

      {lecture.statut === "erreur" ? (
        <div role="alert" className="message-erreur">
          <span>
            Impossible de charger les annonces : vérifie ta connexion, puis{" "}
            <Link href={adresseFiltres(filtres)} className="lien-feuille">
              réessaie
            </Link>
            .
          </span>
        </div>
      ) : lecture.annonces.length === 0 ? (
        <EtatVide filtre={filtre} toutes={adresseFiltres({ type: null, categorie: null, campus: filtres.campus })} campus={libelleCampus(campus)} />
      ) : (
        <>
          <p className="compte-annonces">
            {lecture.annonces.length} annonce{lecture.annonces.length > 1 ? "s" : ""}
            {filtre ? " pour ces filtres" : " en ce moment"}
          </p>
          <ul className="grille-annonces" aria-label="Annonces">
            {lecture.annonces.map((a, i) => (
              <li key={a.id} className="apparition" style={{ animationDelay: `${Math.min(i, 10) * 45}ms` }}>
                <ViewTransition name={`annonce-${a.id}`} share="morph" default="none">
                  <CarteUnivers
                    type={a.type}
                    categorie={a.categorie}
                    titre={a.titre}
                    description={a.description}
                    prenom={a.profils?.prenom ?? "Un élève"}
                    quand={ilYa(new Date(a.cree_le))}
                    href={`/annonces/${a.id}`}
                    className="carte-liste"
                  />
                </ViewTransition>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function BarreFiltres({ filtres }: { filtres: Filtres }) {
  const pastille = (actif: boolean, href: string, contenu: React.ReactNode, cle: string) => (
    <Link key={cle} href={href} aria-current={actif ? "true" : undefined} className="filtre" scroll={false}>
      {contenu}
    </Link>
  );
  return (
    <nav aria-label="Filtrer les annonces" className="barre-filtres">
      <div className="filtres-ligne" role="group" aria-label="Type">
        {pastille(!filtres.type, adresseFiltres({ ...filtres, type: null }), "Tout", "tout")}
        {TYPES_ANNONCE.map((t) => pastille(filtres.type === t.id, adresseFiltres({ ...filtres, type: t.id }), t.libelle, t.id))}
      </div>
      <div className="filtres-ligne filtres-defilants" role="group" aria-label="Catégorie">
        {pastille(!filtres.categorie, adresseFiltres({ ...filtres, categorie: null }), "Toutes", "toutes")}
        {CATEGORIES.map((c) =>
          pastille(
            filtres.categorie === c.id,
            adresseFiltres({ ...filtres, categorie: c.id }),
            <>
              <span className="pastille-icone" data-univers={c.id}>
                <IconeCategorie categorie={c.id} taille={14} />
              </span>
              {c.libelle}
            </>,
            c.id,
          ),
        )}
      </div>
    </nav>
  );
}


// Visiteur sans campus choisi : les 6 campus ESP, puis la liste du campus choisi (adresse partageable)
function ChoixCampusVisiteur() {
  return (
    <section aria-labelledby="titre-choix-campus" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 id="titre-choix-campus" className="titre-annonce text-[32px]">
          Quel campus ?
        </h2>
        <p className="text-sur-feuille-doux">
          Trokéo relie les étudiants de l’ESP d’un même campus. Choisis-en un pour voir ses annonces ; avec ton compte, tu arrives directement sur le tien.
        </p>
      </div>
      <ul className="choix-campus" aria-label="Campus de l’ESP">
        {CAMPUS.map((c, i) => (
          <li key={c.id}>
            <Link href={`/annonces?campus=${c.id}`} className="tuile-campus" data-rang={i} style={{ animationDelay: `${i * 50}ms` }}>
              <span className="tuile-campus-nom">{c.libelle}</span>
              <span className="tuile-campus-texte">Voir les annonces</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function EtatVide({ filtre, toutes, campus }: { filtre: boolean; toutes: string; campus: string }) {
  return (
    <div className="etat-vide">
      <Objets3D objets={[{ nom: "piece", x: 0, y: 0, taille: 0.75 }]} className="etat-vide-objet">
        <IconeCategorie categorie="autre" taille={72} />
      </Objets3D>
      <div className="flex flex-col items-center gap-3 text-center">
        <h2 className="titre-annonce text-[28px]">{filtre ? "Rien pour ces filtres" : campus ? `Le campus de ${campus} est encore calme` : "Le campus est encore calme"}</h2>
        <p className="text-base text-sur-feuille-doux">
          {filtre ? "Essaie une autre catégorie, ou regarde tout ce qui est en ligne." : "Sois la première personne à proposer un talent ou à demander un coup de main."}
        </p>
        <Link href={filtre ? toutes : "/annonces/publier"} className="btn btn-citron mt-2">
          {filtre ? "Voir toutes les annonces" : "Publier la première annonce"}
        </Link>
      </div>
    </div>
  );
}
