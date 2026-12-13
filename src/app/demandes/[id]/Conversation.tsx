"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { fusionnerMessages, MESSAGE_CONVERSATION_MAX, validerTexteMessage, type Message } from "../../../lib/message";
import { longueur } from "../../../lib/publier";
import { clientNavigateur } from "../../../lib/supabase/navigateur";
import { actualiserBadge } from "../../badge";
import { envoyerMessage, lireConversation } from "../conversation";

type Props = { demande: string; moi: string; prenomAutre: string; initiaux: Message[] };

const heure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const jour = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
const SECOURS_MS = 15_000;

// F2-F3 : la conversation d'une demande acceptée. Les nouveaux messages arrivent sans recharger, par le temps réel
// de Supabase (la RLS ne les envoie qu'aux deux participants) ; si le temps réel est coupé, une lecture de secours
// toutes les 15 secondes prend le relais. Tout le texte est affiché par React, donc échappé.
export default function Conversation({ demande, moi, prenomAutre, initiaux }: Props) {
  const [messages, setMessages] = useState<Message[]>(initiaux);
  const [texte, setTexte] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, demarrer] = useTransition();
  const fil = useRef<HTMLOListElement>(null);
  const id = useId();

  // Temps réel : chaque nouveau message de cette conversation, puis lecture (qui marque « lu » côté serveur)
  useEffect(() => {
    let actif = true;
    const actualiser = async () => {
      const lus = await lireConversation(demande);
      if (actif && lus) setMessages((m) => fusionnerMessages(m, lus));
      // C6 : des messages reçus viennent d'être marqués lus → le badge de l'en-tête s'éteint
      if (actif && lus?.some((m) => m.expediteur !== moi && !m.lu)) void actualiserBadge();
    };
    const supabase = clientNavigateur();
    const canal = supabase
      ?.channel(`conversation-${demande}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `demande=eq.${demande}` }, (charge: { new: unknown }) => {
        const m = charge.new as Message;
        setMessages((actuels) => fusionnerMessages(actuels, [m]));
        if (m.expediteur !== moi) void actualiser();
      })
      .subscribe();
    const secours = setInterval(() => {
      if (document.visibilityState === "visible") void actualiser();
    }, SECOURS_MS);
    return () => {
      actif = false;
      clearInterval(secours);
      if (canal && supabase) void supabase.removeChannel(canal);
    };
  }, [demande, moi]);

  // Le dernier message reste visible
  useEffect(() => {
    const liste = fil.current;
    if (liste) liste.scrollTop = liste.scrollHeight;
  }, [messages.length]);

  const verifie = validerTexteMessage(texte);
  const n = longueur(texte.normalize("NFC"));

  function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (verifie.erreur) {
      setErreur(verifie.erreur);
      return;
    }
    setErreur(null);
    demarrer(async () => {
      try {
        const r = await envoyerMessage(demande, texte);
        if (r.ok) {
          setMessages((m) => fusionnerMessages(m, [r.message]));
          setTexte("");
        } else setErreur(r.erreur);
      } catch {
        setErreur("Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.");
      }
    });
  }

  // Un séparateur avant le premier message de chaque jour
  const jours = messages.map((m) => jour.format(new Date(m.cree_le)));
  return (
    <section aria-labelledby={`${id}-titre`} className="conversation">
      <h2 id={`${id}-titre`} className="volet-titre">
        Conversation avec {prenomAutre}
      </h2>
      {messages.length === 0 ? (
        <p className="conversation-vide">Écris le premier message : présente-toi et proposez-vous un moment pour en parler.</p>
      ) : (
        <ol ref={fil} className="fil-messages" aria-live="polite" aria-relevant="additions">
          {messages.map((m, i) => {
            const date = new Date(m.cree_le);
            const leJour = jours[i];
            const separateur = i === 0 || leJour !== jours[i - 1];
            const mien = m.expediteur === moi;
            return (
              <li key={m.id} className="fil-ligne" data-mien={mien}>
                {separateur ? <p className="fil-jour">{leJour}</p> : null}
                <div className="message-bulle" data-mien={mien}>
                  <span className="sr-only">{mien ? "Toi : " : `${prenomAutre} : `}</span>
                  <p className="bulle-texte">{m.texte}</p>
                  <time dateTime={m.cree_le} className="bulle-heure">
                    {heure.format(date)}
                  </time>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <form onSubmit={envoyer} noValidate className="composer">
        <label htmlFor={`${id}-texte`} className="sr-only">
          Ton message à {prenomAutre}
        </label>
        <textarea
          id={`${id}-texte`}
          name="texte"
          rows={2}
          value={texte}
          maxLength={MESSAGE_CONVERSATION_MAX * 3}
          onChange={(e) => setTexte(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={`Écris à ${prenomAutre}…`}
          aria-invalid={Boolean(erreur)}
          aria-describedby={`${id}-aide${erreur ? ` ${id}-erreur` : ""}`}
          className="champ champ-texte composer-champ"
        />
        <button type="submit" disabled={envoi} data-pret={!verifie.erreur} className="btn btn-citron composer-bouton">
          {envoi ? "Envoi…" : "Envoyer"}
        </button>
        <p id={`${id}-aide`} className="composer-aide">
          <span>Entrée pour envoyer, Maj + Entrée pour aller à la ligne</span>
          <span aria-hidden="true" className="compteur" data-depasse={n > MESSAGE_CONVERSATION_MAX}>
            {n} / {MESSAGE_CONVERSATION_MAX}
          </span>
        </p>
        {erreur ? (
          <p id={`${id}-erreur`} role="alert" className="erreur-champ composer-erreur">
            {erreur}
          </p>
        ) : null}
      </form>
    </section>
  );
}
