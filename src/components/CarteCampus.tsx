import Image from "next/image";
import type { Campus } from "../lib/campus";
import { PHOTOS_CAMPUS } from "../lib/campus-photos";

// Contenu d'une carte de campus (19/11, d'après ton exemple) : la photo de la ville dans un cadre arrondi, le nom,
// « Campus ESP », le lieu et le photographe, puis la pilule d'action (absente sur les cartes d'information).
// La carte elle-même (lien, bouton ou simple élément de liste) est posée par la page : un seul élément cliquable.
export default function CarteCampus({ campus, libelle, action, choisi = false }: { campus: Campus; libelle: string; action?: string; choisi?: boolean }) {
  const photo = PHOTOS_CAMPUS[campus];
  return (
    <>
      <span className="tuile-campus-cadre">
        <Image src={`/campus/${campus}.webp`} alt="" width={800} height={640} sizes="(min-width: 48rem) 360px, 50vw" className="tuile-campus-photo" />
      </span>
      <span className="tuile-campus-corps">
        <span className="tuile-campus-nom">{libelle}</span>
        <span className="tuile-campus-texte">Campus ESP</span>
        <span className="tuile-campus-infos">
          <span>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
              <circle cx="12" cy="9.5" r="2.5" />
            </svg>
            {photo.lieu}
          </span>
          <span>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
            <span className="sr-only">Photo : </span>
            {photo.auteur}
          </span>
        </span>
        {action ? (
          <span className="tuile-campus-pilule" data-choisi={choisi || undefined}>
            {action}
            <span aria-hidden="true">{choisi ? "✓" : "→"}</span>
          </span>
        ) : null}
      </span>
    </>
  );
}
