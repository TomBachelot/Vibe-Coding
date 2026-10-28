"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ETAPES } from "./etapes";

// Ordinateur : « Comment ça marche » ouvre les 3 étapes dans une fenêtre au-dessus de l'accueil.
// Élément <dialog> du navigateur : le clavier reste dans la fenêtre, Échap la ferme, le fond devient inerte
// (modèle « Dialog (Modal) » des WAI-ARIA Authoring Practices). À la fermeture, la main revient au bouton.
export default function ModaleEtapes() {
  const [ouverte, setOuverte] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  const fenetre = useRef<HTMLDialogElement>(null);
  const titre = useId();

  useEffect(() => {
    if (ouverte) fenetre.current?.showModal();
  }, [ouverte]);

  const fermer = () => {
    setOuverte(false);
    bouton.current?.focus();
  };

  return (
    <>
      <button ref={bouton} type="button" aria-haspopup="dialog" onClick={() => setOuverte(true)} className="lien lien-bouton inline-flex min-h-11 items-center text-base">
        Comment ça marche
      </button>
      {ouverte && (
        // Un clic hors de la feuille tombe sur le fond sombre, qui appartient au <dialog> lui-même : il ferme la fenêtre
        <dialog
          ref={fenetre}
          aria-labelledby={titre}
          className="modale"
          onClose={fermer}
          onClick={(e) => {
            if (e.target === e.currentTarget) fenetre.current?.close();
          }}
        >
          <div className="flex flex-col gap-6 p-7 md:p-9">
            <div className="flex items-start justify-between gap-4">
              <h2 id={titre} className="titre-fiche">
                Comment ça marche
              </h2>
              <button type="button" onClick={() => fenetre.current?.close()} className="btn-rond border-feuille-bord bg-feuille-surface text-sur-feuille">
                <span className="sr-only">Fermer</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12" />
                  <path d="M18 6L6 18" />
                </svg>
              </button>
            </div>
            <ol className="flex flex-col">
              {ETAPES.map((etape) => (
                <li key={etape.numero} className="flex items-start gap-4 border-t border-feuille-filet py-4 first:border-t-0 first:pt-0">
                  <span aria-hidden="true" className="etape-numero min-w-[34px] text-[28px] leading-none text-feuille-accent">
                    {etape.numero}
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="text-[17px] font-semibold">{etape.titre}</span>
                    <span className="text-[15px] leading-snug text-sur-feuille-doux">{etape.texte}</span>
                  </span>
                </li>
              ))}
            </ol>
            <Link href="/inscription" className="btn btn-citron self-start">
              Créer mon compte
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14" />
                <path d="m13 6 6 6-6 6" />
              </svg>
            </Link>
          </div>
        </dialog>
      )}
    </>
  );
}
