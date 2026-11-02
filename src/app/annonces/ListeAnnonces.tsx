import Link from "next/link";
import { ViewTransition } from "react";
import CarteUnivers from "../../components/CarteUnivers";
import IconeCategorie from "../../components/IconeCategorie";
import Objets3D from "../../components/Objets3D";
import { CATEGORIES, TYPES_ANNONCE } from "../../lib/annonces";
import { adresseFiltres, lireFiltres, type Filtres } from "../../lib/filtres";
import { ilYa } from "../../lib/temps";
import { lireAnnonces } from "./lire-liste";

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
