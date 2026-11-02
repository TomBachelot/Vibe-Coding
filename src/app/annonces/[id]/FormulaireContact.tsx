"use client";

import { startTransition, useActionState, useId, useState } from "react";
import { MESSAGE_MAX, validerMessage } from "../../../lib/demande";
import { longueur } from "../../../lib/publier";
import type { EtatContact } from "./actions";

type Action = (etat: EtatContact, donnees: FormData) => Promise<EtatContact>;
const MESSAGE_RESEAU = "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.";

// C2 : demander le contact depuis la fiche. Léa est prévenue de ce que Sam verra s'il accepte (règle d'or 1).
export default function FormulaireContact({ action, annonce, prenom }: { action: Action; annonce: string; prenom: string }) {
  const [message, setMessage] = useState("");
  const [quitte, setQuitte] = useState(false);
  const [etat, envoyer, enCours] = useActionState<EtatContact, FormData>(
    async (precedent, donnees) => {
      try {
        const r = await action(precedent, donnees);
        if (r.message !== undefined) setMessage(r.message);
        return r;
      } catch {
        return { statut: "saisie", general: MESSAGE_RESEAU };
      }
    },
    { statut: "saisie" },
  );
  const id = useId();
  const verifie = validerMessage(message);
  const erreur = etat.erreur ?? (quitte ? verifie.erreur : undefined);
  const n = longueur(message.normalize("NFC"));

  return (
    <form
      action={envoyer}
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        startTransition(() => envoyer(d));
      }}
      noValidate
      className="carte-contact"
    >
      <h2 className="titre-section-feuille">Demander le contact</h2>
      {etat.general ? (
        <p role="alert" className="message-erreur">
          {etat.general}
        </p>
      ) : null}
      <input type="hidden" name="annonce" value={annonce} />
      <div className="champ-bloc">
        <div className="ligne-libelle">
          <label htmlFor={`${id}-message`} className="libelle">
            Ton message à {prenom}
          </label>
          <span aria-hidden="true" className="compteur" data-depasse={n > MESSAGE_MAX}>
            {n} / {MESSAGE_MAX}
          </span>
        </div>
        <textarea
          id={`${id}-message`}
          name="message"
          rows={4}
          maxLength={MESSAGE_MAX * 3}
          placeholder={`Bonjour ${prenom}, …`}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onBlur={() => message.trim() && setQuitte(true)}
          aria-invalid={Boolean(erreur)}
          aria-describedby={`${id}-prevenu${erreur ? ` ${id}-erreur` : ""}`}
          className="champ champ-texte"
        />
        {erreur ? (
          <p id={`${id}-erreur`} className="erreur-champ">
            {erreur}
          </p>
        ) : null}
      </div>
      {/* Règle d'or 1 : Léa sait ce qui sera montré, et quand */}
      <p id={`${id}-prevenu`} className="encart-prive">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
          <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
          <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
        </svg>
        Si {prenom} accepte, tu verras son email, et {prenom} verra le tien (et ton téléphone si tu l’as renseigné). Avant, rien n’est montré.
      </p>
      <button type="submit" disabled={enCours} data-pret={!verifie.erreur} className="btn btn-citron">
        {enCours ? "Envoi…" : "Envoyer ma demande"}
      </button>
    </form>
  );
}
