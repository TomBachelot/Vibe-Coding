"use client";

import Link from "next/link";
import { useState } from "react";
import ObjetUnivers from "../../components/ObjetUnivers";
import { CATEGORIES, TYPES_ANNONCE, type Categorie } from "../../lib/annonces";

// Ce qu'une ligne montre : des données publiques seulement (jamais une coordonnée), déjà lues par le serveur
// exemple : annonce de la simulation (19/11), signalée par une pastille « Exemple »
export type LigneAnnonce = { id: string; type: string; categorie: string; titre: string; description: string; prenom: string; quand: string; exemple?: boolean; univers?: string | null };

const ORDINATEUR = "(min-width: 64rem)";

const univers = (categorie: string) => (CATEGORIES.find((c) => c.id === categorie)?.id ?? "autre") as Categorie;
const libelleUnivers = (categorie: string, libre?: string | null) => libre || (CATEGORIES.find((c) => c.id === categorie)?.libelle ?? "Autre");
const libelleType = (type: string) => TYPES_ANNONCE.find((t) => t.id === type)?.libelle ?? "";

// Liste des annonces en deux volets (12/11, ton choix) : sur ordinateur, la liste compacte à gauche et l'annonce
// choisie à droite, sans changer de page ; sur téléphone (ou avec Ctrl, Cmd, Maj, ou le clic du milieu), chaque
// ligne ouvre la fiche, comme un lien ordinaire. Sans JavaScript, les lignes sont de simples liens vers la fiche.
// Tout le texte passe par React : un titre « <script> » s'affiche comme du texte.
export default function DeuxVolets({ annonces, resume }: { annonces: LigneAnnonce[]; resume?: string }) {
  const [choisie, setChoisie] = useState(annonces[0]?.id ?? null);
  const apercu = annonces.find((a) => a.id === choisie) ?? annonces[0];

  function choisir(evenement: React.MouseEvent<HTMLAnchorElement>, id: string) {
    if (evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return;
    if (typeof window.matchMedia !== "function" || !window.matchMedia(ORDINATEUR).matches) return;
    evenement.preventDefault();
    setChoisie(id);
  }

  return (
    <div className="deux-volets">
      {/* La liste et son nombre d'annonces ; sur ordinateur, seule la liste défile */}
      <div className="volet-gauche">
        {resume ? <p className="compte-annonces">{resume}</p> : null}
        <ul className="volet-liste" aria-label="Annonces">
          {annonces.map((a, i) => (
            <li key={a.id} className="apparition" style={{ animationDelay: `${Math.min(i, 10) * 35}ms` }}>
              <article className="ligne-annonce" data-univers={univers(a.categorie)} data-choisie={a.id === apercu?.id || undefined}>
                {/* L'objet 3D nacré de l'univers, comme sur les cartes de l'accueil (26/11) */}
                <ObjetUnivers univers={univers(a.categorie)} taille="56px" className="ligne-annonce-objet" />
                <div className="flex min-w-0 flex-col gap-1">
                  <h3 className="ligne-annonce-titre">
                    <Link href={`/annonces/${a.id}`} className="lien-carte" onClick={(e) => choisir(e, a.id)}>
                      <span className="sr-only">Voir l’annonce :</span> {a.titre}
                    </Link>
                  </h3>
                  <p className="ligne-annonce-meta">
                    {a.exemple ? (
                      <>
                        <span className="pastille-exemple">Exemple</span>{" "}
                      </>
                    ) : null}
                    {libelleType(a.type)} · {libelleUnivers(a.categorie, a.univers)} · {a.prenom} · {a.quand}
                  </p>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </div>

      {apercu ? (
        <section aria-labelledby="apercu-titre" className="volet-apercu" data-univers={univers(apercu.categorie)}>
          {/* Annonce le changement d'annonce aux lecteurs d'écran, sans déplacer le focus */}
          <p className="sr-only" aria-live="polite">
            Aperçu : {apercu.titre}
          </p>
          <div key={apercu.id} className="apercu-contenu">
            <div className="apercu-haut">
              <ObjetUnivers univers={univers(apercu.categorie)} taille="88px" className="apercu-objet" />
              <p className="apercu-etiquettes">
                <span aria-hidden="true" className="pastille-point" />
                <span className="apercu-type">{libelleType(apercu.type)}</span>
                <span className="sr-only"> · </span>
                <span>{libelleUnivers(apercu.categorie, apercu.univers)}</span>
                {apercu.exemple ? (
                  <>
                    <span className="sr-only"> · </span>
                    <span className="pastille-exemple">Exemple</span>
                  </>
                ) : null}
              </p>
            </div>
            <h2 id="apercu-titre" className="apercu-titre">
              {apercu.titre}
            </h2>
            <p className="apercu-auteur">
              <span aria-hidden="true" className="avatar">
                {[...apercu.prenom][0]?.toUpperCase()}
              </span>
              {apercu.prenom} · {apercu.quand}
            </p>
            <p className="apercu-description">{apercu.description}</p>
            <div className="apercu-actions">
              <Link href={`/annonces/${apercu.id}#contact`} className="btn btn-citron">
                Demander le contact
              </Link>
              <Link href={`/annonces/${apercu.id}`} className="lien-feuille">
                Ouvrir l’annonce
              </Link>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
