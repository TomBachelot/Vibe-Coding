import Link from "next/link";
import IconeCategorie from "../../components/IconeCategorie";
import Objets3D from "../../components/Objets3D";
import { CATEGORIES, TYPES_ANNONCE, type Categorie } from "../../lib/annonces";
import { adresseFiltres, lireFiltres, type Filtres } from "../../lib/filtres";
import { ilYa } from "../../lib/temps";
import { lireAnnonces, type CarteAnnonce } from "./lire-liste";

type Recherche = Promise<Record<string, string | string[] | undefined>>;

// Liste des annonces ouvertes (B3), visible sans compte, avec ses filtres (B4). Tout le texte passe par React,
// donc il est échappé : un titre « <script> » s'affiche comme du texte.
export default async function ListeAnnonces({ searchParams }: { searchParams: Recherche }) {
  const filtres = lireFiltres(await searchParams);
  const lecture = await lireAnnonces(filtres);
  const filtre = Boolean(filtres.type || filtres.categorie);

  return (
    <div className="flex flex-col gap-8">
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
        <EtatVide filtre={filtre} />
      ) : (
        <>
          <p className="compte-annonces">
            {lecture.annonces.length} annonce{lecture.annonces.length > 1 ? "s" : ""}
            {filtre ? " pour ces filtres" : " en ce moment"}
          </p>
          <ul className="grille-annonces" aria-label="Annonces">
            {lecture.annonces.map((a, i) => (
              <li key={a.id} className="apparition" style={{ animationDelay: `${Math.min(i, 10) * 45}ms` }}>
                <Carte annonce={a} />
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
              <IconeCategorie categorie={c.id} taille={16} />
              {c.libelle}
            </>,
            c.id,
          ),
        )}
      </div>
    </nav>
  );
}

function Carte({ annonce: a }: { annonce: CarteAnnonce }) {
  const type = TYPES_ANNONCE.find((t) => t.id === a.type);
  const categorie = CATEGORIES.find((c) => c.id === a.categorie);
  const prenom = a.profils?.prenom ?? "Un élève";
  return (
    <article className="carte-liste" data-type={a.type}>
      <div className="vignette-annonce vignette-liste" aria-hidden="true">
        <IconeCategorie categorie={(categorie?.id ?? "autre") as Categorie} taille={58} className="icone-flottante" />
      </div>
      <div className="carte-annonce-corps">
        <p className="pastilles-annonce">
          <span className="pastille-type" data-type={a.type}>
            {type?.libelle}
          </span>
          <span className="sr-only">{" · "}</span>
          <span className="pastille-categorie">{categorie?.libelle}</span>
        </p>
        <h2 className="titre-carte">
          {/* Le lien couvre toute la carte ; son nom dit où il mène */}
          <Link href={`/annonces/${a.id}`} className="lien-carte">
            <span className="sr-only">Voir l’annonce :</span> {a.titre}
          </Link>
        </h2>
        <p className="description-carte description-courte">{a.description}</p>
        <p className="auteur-carte">
          <span aria-hidden="true" className="avatar">
            {[...prenom][0]?.toUpperCase()}
          </span>
          {prenom}
          <span className="date-carte">· {ilYa(new Date(a.cree_le))}</span>
        </p>
      </div>
    </article>
  );
}

function EtatVide({ filtre }: { filtre: boolean }) {
  return (
    <div className="etat-vide">
      <Objets3D objets={[{ nom: "piece", x: 0, y: 0, taille: 0.75 }]} className="etat-vide-objet">
        <IconeCategorie categorie="autre" taille={72} />
      </Objets3D>
      <div className="flex flex-col items-center gap-3 text-center">
        <h2 className="titre-annonce text-[28px]">{filtre ? "Rien pour ces filtres" : "Le campus est encore calme"}</h2>
        <p className="text-base text-sur-feuille-doux">
          {filtre ? "Essaie une autre catégorie, ou regarde tout ce qui est en ligne." : "Sois la première personne à proposer un talent ou à demander un coup de main."}
        </p>
        <Link href={filtre ? "/annonces" : "/annonces/publier"} className="btn btn-citron mt-2">
          {filtre ? "Voir toutes les annonces" : "Publier la première annonce"}
        </Link>
      </div>
    </div>
  );
}
