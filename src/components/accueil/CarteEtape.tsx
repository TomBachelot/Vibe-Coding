"use client";

import { useId, useState } from "react";

type Props = { numero: string; titre: string; texte: string; details: string[]; rang: number };

// Une étape de « Comment ça marche » (accueil, 19/11, ton choix) : une carte qui se retourne pour montrer le
// détail. À la souris (768 px et plus), elle pivote le temps du survol ou du focus clavier, et revient seule : un
// clic ne la fige plus (12/12, ta demande). Au toucher, le bouton la retourne et la remet comme avant. Son état
// est annoncé (aria-expanded) ; le dos n'est lu aux lecteurs d'écran qu'une fois retournée.
// Mouvement réduit : pas de rotation, les faces se remplacent en fondu.
const SOURIS = "(hover: hover) and (min-width: 48rem)";
const souris = () => typeof window.matchMedia === "function" && window.matchMedia(SOURIS).matches;

export default function CarteEtape({ numero, titre, texte, details, rang }: Props) {
  const [retournee, setRetournee] = useState(false);
  const id = useId();
  // À la souris, la carte suit le survol et le focus ; au toucher, le bouton la retourne
  const montrer = (oui: boolean) => {
    if (souris()) setRetournee(oui);
  };
  return (
    <li className="ep-etape" style={{ "--rang": rang } as React.CSSProperties} onMouseEnter={() => montrer(true)} onMouseLeave={() => montrer(false)}>
      <div className="ep-etape-carte" data-retournee={retournee || undefined}>
        <div className="ep-etape-face ep-etape-recto" aria-hidden={retournee || undefined}>
          <span aria-hidden="true" className="ep-numero">
            {numero}
          </span>
          <h3 className="ep-sous-titre">{titre}</h3>
          <p className="ep-texte">{texte}</p>
          <span aria-hidden="true" className="ep-etape-indice">
            Voir le détail
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
              <path d="M21 3v5h-5" />
            </svg>
          </span>
        </div>
        <div id={`${id}-dos`} className="ep-etape-face ep-etape-verso" aria-hidden={!retournee || undefined}>
          <p className="ep-etape-verso-titre">
            <span aria-hidden="true">{numero} · </span>
            {titre}
          </p>
          <ul className="ep-etape-details">
            {details.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
      </div>
      <button type="button" className="ep-etape-bouton" aria-expanded={retournee} aria-controls={`${id}-dos`} onFocus={() => montrer(true)} onBlur={() => montrer(false)} onClick={() => !souris() && setRetournee(!retournee)}>
        <span className="sr-only">{`Détail de l’étape « ${titre} »`}</span>
      </button>
    </li>
  );
}
