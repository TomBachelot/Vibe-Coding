import Link from "next/link";
import { redirect } from "next/navigation";
import IconeCategorie from "../../components/IconeCategorie";
import Objets3D from "../../components/Objets3D";
import CarteCampus from "../../components/CarteCampus";
import { CATEGORIES, TYPES_ANNONCE } from "../../lib/annonces";
import { CAMPUS, libelleCampus, lireCampus, type Campus } from "../../lib/campus";
import { adresseFiltres, lireFiltres, type Filtres } from "../../lib/filtres";
import { lireMonCampus } from "../../lib/mon-campus";
import { lireSession } from "../../lib/session";
import { ilYa } from "../../lib/temps";
import DeuxVolets from "./DeuxVolets";
import { lireAnnonces, lireUniversLibres } from "./lire-liste";

type Recherche = Promise<Record<string, string | string[] | undefined>>;

// Liste des annonces ouvertes (B3), visible sans compte, avec ses filtres (B4), en deux volets (12/11, DeuxVolets.tsx). Tout le texte passe par React,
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
  const [lecture, libres] = await Promise.all([lireAnnonces({ ...lus, campus }), lireUniversLibres(campus)]);
  const filtre = Boolean(filtres.type || filtres.categorie || filtres.univers);
  const nombre = lecture.statut === "ok" ? lecture.annonces.length : 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Une seule barre (26/11, « optimisation de l'espace ») : sur ordinateur, le campus et le nombre d'annonces
          sur une ligne, les filtres (type puis univers) sur la suivante */}
      <div className="barre-annonces">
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
        <BarreFiltres filtres={filtres} libres={libres} />
        {nombre > 0 ? (
          <p className="compte-annonces">
            {nombre} annonce{nombre > 1 ? "s" : ""}
            {filtre ? " pour ces filtres" : " en ce moment"}
          </p>
        ) : null}
      </div>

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
        <EtatVide filtre={filtre} toutes={adresseFiltres({ type: null, categorie: null, univers: null, campus: filtres.campus })} campus={libelleCampus(campus)} />
      ) : (
        <>
          <DeuxVolets
            annonces={lecture.annonces.map((a) => ({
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
        </>
      )}
    </div>
  );
}

function BarreFiltres({ filtres, libres }: { filtres: Filtres; libres: string[] }) {
  const pastille = (actif: boolean, href: string, contenu: React.ReactNode, cle: string) => (
    <Link key={cle} href={href} aria-current={actif ? "true" : undefined} className="filtre" scroll={false}>
      {contenu}
    </Link>
  );
  return (
    <nav aria-label="Filtrer les annonces" className="barre-filtres barre-filtres-epure">
      <div className="filtres-ligne" role="group" aria-label="Type">
        {pastille(!filtres.type, adresseFiltres({ ...filtres, type: null }), "Tout", "tout")}
        {TYPES_ANNONCE.map((t) => pastille(filtres.type === t.id, adresseFiltres({ ...filtres, type: t.id }), t.libelle, t.id))}
      </div>
      <div className="filtres-ligne filtres-defilants" role="group" aria-label="Catégorie">
        {pastille(!filtres.categorie, adresseFiltres({ ...filtres, categorie: null, univers: null }), "Toutes", "toutes")}
        {CATEGORIES.map((c) =>
          pastille(
            filtres.categorie === c.id && !filtres.univers,
            adresseFiltres({ ...filtres, categorie: c.id, univers: null }),
            <>
              <span aria-hidden="true" className="pastille-point" data-univers={c.id} />
              {c.libelle}
            </>,
            c.id,
          ),
        )}
        {/* Univers libres (26/11) créés par les étudiants du campus, les plus utilisés d'abord */}
        {libres.map((u) =>
          pastille(
            filtres.univers === u,
            adresseFiltres({ ...filtres, categorie: "autre", univers: u }),
            <>
              <span aria-hidden="true" className="pastille-point" data-univers="autre" />
              {u}
            </>,
            `u-${u}`,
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
