import Link from "next/link";
import { CATEGORIES, TYPES_ANNONCE, type Categorie } from "../lib/annonces";
import IconeCategorie from "./IconeCategorie";

type Props = {
  type: string;
  categorie: string;
  // Univers libre d'une annonce « Autre » (26/11), affiché à la place de « Autre »
  univers?: string;
  titre: string;
  description: string;
  prenom: string;
  quand?: string;
  // Lien vers la fiche : toute la carte devient cliquable (un seul arrêt au clavier)
  href?: string;
  // Héros de la carte (objet 3D) ; par défaut, l'icône de la catégorie en grand
  heros?: React.ReactNode;
  // Textes affichés quand un champ est encore vide (aperçu pendant la saisie)
  titreVide?: string;
  descriptionVide?: string;
  // Nom de transition : la carte se transforme en fiche (ViewTransition)
  className?: string;
};

// Carte d'annonce aux couleurs de son univers (inspiration : fond saturé, objet en héros, panneau blanc arrondi).
// Le texte passe par React : un titre « <script> » s'affiche comme du texte.
export default function CarteUnivers({ type, categorie, univers: libre, titre, description, prenom, quand, href, heros, titreVide, descriptionVide, className = "" }: Props) {
  const t = TYPES_ANNONCE.find((x) => x.id === type);
  const c = CATEGORIES.find((x) => x.id === categorie);
  const univers = (c?.id ?? "autre") as Categorie;
  return (
    <article className={`carte-univers ${className}`} data-univers={c ? univers : "aucun"} data-type={t?.id ?? "aucun"}>
      <div className="carte-univers-haut">
        <p className="pastilles-univers">
          <span className="pastille-univers">{t?.libelle ?? "Je propose ou je cherche ?"}</span>
          <span className="sr-only">{" · "}</span>
          <span className="pastille-univers pastille-univers-claire">{libre || (c?.libelle ?? "Univers ?")}</span>
        </p>
        <div className="carte-univers-heros" aria-hidden="true">
          {heros ?? <IconeCategorie categorie={univers} taille={76} className="icone-heros" />}
        </div>
      </div>
      <div className="carte-univers-panneau">
        <h3 className="carte-univers-titre" data-vide={!titre}>
          {href ? (
            <Link href={href} className="lien-carte">
              <span className="sr-only">Voir l’annonce :</span> {titre}
            </Link>
          ) : (
            titre || titreVide
          )}
        </h3>
        <p className="carte-univers-texte" data-vide={!description}>
          {description || descriptionVide}
        </p>
        <p className="carte-univers-auteur">
          <span aria-hidden="true" className="avatar">
            {[...prenom][0]?.toUpperCase()}
          </span>
          {prenom}
          {quand ? <span className="date-carte">· {quand}</span> : null}
        </p>
      </div>
    </article>
  );
}
