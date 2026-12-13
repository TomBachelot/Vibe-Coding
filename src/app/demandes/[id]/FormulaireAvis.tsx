"use client";

import { startTransition, useActionState, useId, useState } from "react";
import { AVIS_COMMENTAIRE_MAX, LIBELLES_NOTE, NOTES, type EtatAvis } from "../../../lib/avis";
import { longueur } from "../../../lib/publier";

type Props = {
  demande: string;
  prenomAutre: string;
  action: (etat: EtatAvis, donnees: FormData) => Promise<EtatAvis>;
  existant: { note: number; commentaire: string | null } | null;
};

function Etoiles({ note }: { note: number }) {
  return (
    <span className="etoiles" aria-label={`${note} sur 5`} role="img">
      {NOTES.map((n) => (
        <svg key={n} width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" data-pleine={n <= note}>
          <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
        </svg>
      ))}
    </span>
  );
}

// H1 : laisser un avis sur l'autre personne, une seule fois. Une note de 1 à 5 (boutons radio, utilisables au
// clavier avec les flèches) et un commentaire facultatif de 300 caractères, publié sur son profil public.
export default function FormulaireAvis({ demande, prenomAutre, action, existant }: Props) {
  const id = useId();
  const [etat, envoyer, enCours] = useActionState<EtatAvis, FormData>(
    async (precedent, donnees) => {
      try {
        return await action(precedent, donnees);
      } catch {
        return { ...precedent, statut: "saisie", erreur: "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie." };
      }
    },
    existant ? { statut: "publie", note: existant.note, commentaire: existant.commentaire ?? "" } : { statut: "saisie" },
  );
  const [texte, setTexte] = useState(etat.commentaire ?? "");
  const [note, setNote] = useState<number>(etat.note ?? 0);
  const n = longueur(texte.normalize("NFC"));

  return (
    <section aria-labelledby={`${id}-titre`} className="avis-demande">
      <h2 id={`${id}-titre`} className="volet-titre">
        Ton avis sur {prenomAutre}
      </h2>
      {etat.statut === "publie" ? (
        <div className="avis-publie" role="status">
          <Etoiles note={etat.note ?? 0} />
          <p>{etat.commentaire ? `« ${etat.commentaire} »` : "Sans commentaire."}</p>
          <p className="text-[14px] text-sur-feuille-doux">Ton avis est publié sur le profil de {prenomAutre}. Un avis ne se modifie pas.</p>
        </div>
      ) : (
        <form
          action={envoyer}
          onSubmit={(e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            startTransition(() => envoyer(d));
          }}
          noValidate
          className="flex flex-col gap-4"
        >
          <input type="hidden" name="demande" value={demande} />
          <fieldset className="flex flex-col gap-2">
            <legend className="etiquette mb-2">Ta note</legend>
            <div className="choix-note">
              {NOTES.map((v) => (
                <label key={v} className="choix-etoile" data-allumee={v <= note}>
                  <input type="radio" name="note" value={v} checked={note === v} onChange={() => setNote(v)} className="sr-only" />
                  <svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
                  </svg>
                  <span className="sr-only">
                    {v} sur 5 : {LIBELLES_NOTE[v]}
                  </span>
                </label>
              ))}
              <span className="choix-note-libelle" aria-hidden="true">
                {note ? LIBELLES_NOTE[note] : ""}
              </span>
            </div>
          </fieldset>
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-commentaire`} className="etiquette">
              Un mot sur l’échange (facultatif)
            </label>
            <textarea
              id={`${id}-commentaire`}
              name="commentaire"
              rows={3}
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
              maxLength={AVIS_COMMENTAIRE_MAX * 3}
              aria-describedby={`${id}-aide`}
              className="champ champ-texte avis-champ"
              placeholder={`Comment s’est passé l’échange avec ${prenomAutre} ?`}
            />
            <p id={`${id}-aide`} className="flex justify-between gap-3 text-[13px] text-sur-feuille-doux">
              <span>Publié sur son profil public, avec ton prénom. Jamais de coordonnées.</span>
              <span className="compteur" data-depasse={n > AVIS_COMMENTAIRE_MAX}>
                {n} / {AVIS_COMMENTAIRE_MAX}
              </span>
            </p>
          </div>
          {etat.erreur ? (
            <p role="alert" className="message-erreur">
              {etat.erreur}
            </p>
          ) : null}
          <button type="submit" disabled={enCours} className="btn btn-contour-feuille self-start">
            {enCours ? "Publication…" : "Publier mon avis"}
          </button>
        </form>
      )}
    </section>
  );
}
