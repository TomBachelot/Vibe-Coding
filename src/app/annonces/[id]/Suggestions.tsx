"use client";

import { startTransition, useActionState, useId, useState } from "react";
import type { Suggestion } from "../../../lib/ia/suggestion";
import type { EtatSuggestions } from "./suggestions";

type Props = {
  annonce: string;
  chercher: (etat: EtatSuggestions, donnees: FormData) => Promise<EtatSuggestions>;
  inviter: (annonce: string, invite: string) => Promise<{ ok: true } | { ok: false; erreur: string }>;
};

const RESEAU = "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.";

// G2-G4 : sur mon annonce « Besoin », les personnes suggérées (5 au plus, chacune avec sa raison), puis « Inviter ».
// Rien ne part sans clic : chercher les suggestions, puis inviter, sont deux gestes distincts. La personne invitée
// décide seule de demander le contact.
export default function Suggestions({ annonce, chercher, inviter }: Props) {
  const id = useId();
  const [etat, lancer, enCours] = useActionState<EtatSuggestions, FormData>(
    async (precedent, donnees) => {
      try {
        return await chercher(precedent, donnees);
      } catch {
        return { statut: "erreur", suggestions: [], invites: [], message: RESEAU };
      }
    },
    { statut: "repos", suggestions: [], invites: [] },
  );
  const [invites, setInvites] = useState<Record<string, "envoi" | "ok" | string>>({});

  async function inviterUne(s: Suggestion) {
    setInvites((i) => ({ ...i, [s.profil]: "envoi" }));
    try {
      const r = await inviter(annonce, s.profil);
      setInvites((i) => ({ ...i, [s.profil]: r.ok ? "ok" : r.erreur }));
    } catch {
      setInvites((i) => ({ ...i, [s.profil]: RESEAU }));
    }
  }

  return (
    <section aria-labelledby={`${id}-titre`} className="suggestions">
      <div className="flex flex-col gap-2">
        <h2 id={`${id}-titre`} className="volet-titre">
          Personnes à inviter
        </h2>
        <p className="suggestions-intro">
          Trokéo cherche, sur ton campus, les élèves dont les compétences répondent à ton besoin. Seuls leur prénom et leurs compétences sont utilisés, jamais leurs coordonnées ; ceux qui ont refusé les suggestions n’apparaissent pas.
        </p>
      </div>

      {etat.statut === "repos" || etat.statut === "erreur" ? (
        <form
          action={lancer}
          onSubmit={(e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            startTransition(() => lancer(d));
          }}
          className="flex flex-col gap-3"
        >
          <input type="hidden" name="annonce" value={annonce} />
          {etat.statut === "erreur" ? (
            <p role="alert" className="message-erreur">
              {etat.message}
            </p>
          ) : null}
          <button type="submit" disabled={enCours} className="btn btn-contour-feuille self-start">
            {enCours ? "Recherche…" : "Voir les personnes suggérées"}
          </button>
        </form>
      ) : null}

      {enCours && etat.statut !== "repos" ? <p role="status">Recherche…</p> : null}

      {etat.statut === "vide" ? (
        <p className="etat-vide-simple suggestions-vide">Personne sur ton campus n’a encore les compétences de cet univers. Ton annonce reste visible de tous : quelqu’un pourra te demander le contact.</p>
      ) : null}

      {etat.statut === "secours" && etat.message ? (
        <p role="status" className="encart-prive">
          {etat.message}
        </p>
      ) : null}

      {etat.suggestions.length ? (
        <ul className="liste-suggestions" aria-label="Personnes suggérées">
          {etat.suggestions.map((s) => {
            const deja = etat.invites.includes(s.profil) || invites[s.profil] === "ok";
            const erreur = invites[s.profil] && !["envoi", "ok"].includes(invites[s.profil]) ? invites[s.profil] : null;
            return (
              <li key={s.profil} className="carte-suggestion">
                <span aria-hidden="true" className="avatar avatar-grand">
                  {[...s.prenom][0]?.toUpperCase()}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="carte-suggestion-nom">{s.prenom}</p>
                  <p className="carte-suggestion-raison">{s.raison}</p>
                  {s.competences.length ? (
                    <ul className="carte-suggestion-competences" aria-label={`Compétences de ${s.prenom}`}>
                      {s.competences.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  ) : null}
                  {erreur ? (
                    <p role="alert" className="erreur-champ">
                      {erreur}
                    </p>
                  ) : null}
                </div>
                {deja ? (
                  <p className="carte-suggestion-fait" role="status">
                    Invité·e
                  </p>
                ) : (
                  <button type="button" className="btn btn-contour-feuille" disabled={invites[s.profil] === "envoi"} onClick={() => inviterUne(s)} aria-label={`Inviter ${s.prenom}`}>
                    {invites[s.profil] === "envoi" ? "Envoi…" : "Inviter"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
