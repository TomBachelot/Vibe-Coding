"use client";

import { startTransition, useActionState, useId, useRef, useState } from "react";
import { MOTIFS_SIGNALEMENT, type EtatSignalement } from "../../../lib/signalement";

type Action = (etat: EtatSignalement, donnees: FormData) => Promise<EtatSignalement>;

// F4 : signaler une annonce. Une fenêtre native (<dialog>, posée au-dessus de toute la page par le navigateur,
// jamais coupée par l'en-tête) avec les 6 motifs ; Échap la ferme et rend le focus au bouton. Une seule fois.
export default function Signaler({ action, annonce, deja }: { action: Action; annonce: string; deja: boolean }) {
  const fenetre = useRef<HTMLDialogElement>(null);
  const [ouverte, setOuverte] = useState(false);
  const id = useId();
  const [etat, envoyer, enCours] = useActionState<EtatSignalement, FormData>(
    async (precedent, donnees) => {
      try {
        return await action(precedent, donnees);
      } catch {
        return { statut: "erreur", message: "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie." };
      }
    },
    { statut: deja ? "deja" : "repos" },
  );
  const fini = etat.statut === "envoye" || etat.statut === "deja";

  if (fini && !ouverte) {
    return <p className="signalement-fait">{etat.statut === "envoye" ? "Merci, l’annonce est signalée : la modération va la regarder." : "Tu as signalé cette annonce."}</p>;
  }

  return (
    <>
      <button type="button" className="lien-signaler" onClick={() => {
          setOuverte(true);
          fenetre.current?.showModal();
        }}
        aria-haspopup="dialog"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
        </svg>
        Signaler l’annonce
      </button>
      <dialog ref={fenetre} aria-labelledby={`${id}-titre`} className="fenetre" onClose={() => setOuverte(false)} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <div className="fenetre-corps">
          {fini ? (
            <>
              <h2 id={`${id}-titre`} className="titre-fenetre">
                Merci
              </h2>
              <p>{etat.statut === "envoye" ? "L’annonce est signalée. À 3 signalements de comptes différents, elle est masquée jusqu’à la décision de la modération." : "Tu as déjà signalé cette annonce."}</p>
              <button type="button" className="btn btn-citron self-start" onClick={() => fenetre.current?.close()}>
                Fermer
              </button>
            </>
          ) : (
            <form
              action={envoyer}
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                startTransition(() => envoyer(d));
              }}
              className="flex flex-col gap-5"
            >
              <h2 id={`${id}-titre`} className="titre-fenetre">
                Signaler l’annonce
              </h2>
              <p className="text-[15px] text-sur-feuille-doux">Ton signalement reste anonyme pour l’auteur de l’annonce. Tu ne peux signaler une annonce qu’une fois.</p>
              <input type="hidden" name="annonce" value={annonce} />
              <fieldset className="flex flex-col gap-2">
                <legend className="volet-titre mb-2">Motif</legend>
                {MOTIFS_SIGNALEMENT.map((m, i) => (
                  <label key={m.id} className="choix-motif">
                    <input type="radio" name="motif" value={m.id} required defaultChecked={i === 0} />
                    <span>{m.libelle}</span>
                  </label>
                ))}
              </fieldset>
              {etat.statut === "erreur" ? (
                <p role="alert" className="message-erreur">
                  {etat.message}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={enCours} className="btn btn-citron">
                  {enCours ? "Envoi…" : "Signaler"}
                </button>
                <button type="button" className="btn btn-contour-feuille" onClick={() => fenetre.current?.close()}>
                  Annuler
                </button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
