"use client";

import { startTransition, useActionState, useId, useState } from "react";
import { validerTelephone } from "../../lib/telephone";
import type { EtatProfil } from "./actions";

type Action = (etat: EtatProfil, donnees: FormData) => Promise<EtatProfil>;

// Téléphone facultatif (C1) : vérifié en quittant le champ et sur le serveur ; montré seulement après un accord.
export default function FormulaireTelephone({ action, initial }: { action: Action; initial: string }) {
  const [tel, setTel] = useState(initial);
  const [quitte, setQuitte] = useState(false);
  const [etat, envoyer, enCours] = useActionState<EtatProfil, FormData>(
    async (p, d) => {
      try {
        const r = await action(p, d);
        if (r.statut === "ok" && r.telephone !== undefined) setTel(r.telephone);
        return r;
      } catch {
        return { statut: "erreur", message: "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie." };
      }
    },
    { statut: "repos" },
  );
  const id = useId();
  const verifie = validerTelephone(tel);
  const erreur = etat.statut === "erreur" ? etat.message : quitte ? verifie.erreur : undefined;
  return (
    <form
      action={envoyer}
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        startTransition(() => envoyer(d));
      }}
      noValidate
      className="flex flex-col gap-3"
    >
      <div className="champ-bloc">
        <label htmlFor={`${id}-tel`} className="libelle">
          Téléphone <span className="font-normal text-sur-feuille-doux">(facultatif)</span>
        </label>
        <input
          id={`${id}-tel`}
          name="telephone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="06 12 34 56 78"
          value={tel}
          onChange={(e) => setTel(e.target.value)}
          onBlur={() => tel.trim() && setQuitte(true)}
          aria-invalid={Boolean(erreur)}
          aria-describedby={`${id}-aide${erreur ? ` ${id}-erreur` : ""}`}
          className="champ"
        />
        <p id={`${id}-aide`} className="aide-champ">
          Montré seulement aux personnes dont tu acceptes la demande.
        </p>
        {erreur ? (
          <p id={`${id}-erreur`} className="erreur-champ">
            {erreur}
          </p>
        ) : null}
        {etat.statut === "ok" ? (
          <p role="status" className="message-ok">
            {etat.message}
          </p>
        ) : null}
      </div>
      <button type="submit" disabled={enCours} className="btn btn-contour-feuille self-start">
        {enCours ? "Enregistrement…" : "Enregistrer le téléphone"}
      </button>
    </form>
  );
}
