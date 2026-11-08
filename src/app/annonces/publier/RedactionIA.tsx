"use client";

import { useId, useRef, useState, useTransition } from "react";
import type { ChampsAnnonce } from "../../../lib/publier";
import { longueur } from "../../../lib/publier";
import { LIMITE_REDACTIONS, MESSAGES_REDACTION, TEXTE_VRAC_MAX, TEXTE_VRAC_MIN, type EtatRedaction } from "../../../lib/redaction";

type Props = {
  rediger: (texte: string) => Promise<EtatRedaction>;
  iaDisponible: boolean;
  reste: number | null;
  // Proposition reçue : le parcours se pré-remplit (rien n'est publié)
  onProposition: (valeurs: ChampsAnnonce, incomplet: boolean) => void;
  // Sans l'IA (panne, limite) : le texte tapé devient la description, à compléter étape par étape
  onSansIA: (texte: string) => void;
};

const resteTexte = (n: number | null) => {
  if (n === null) return "";
  if (n === 0) return "Plus de rédaction par l’IA aujourd’hui : reviens demain.";
  return `Il te reste ${n} rédaction${n > 1 ? "s" : ""} par l’IA aujourd’hui (${LIMITE_REDACTIONS} par jour).`;
};

// IA de rédaction (D4, D5), sur la première étape de « Publier » : 2 ou 3 phrases en vrac, et l'IA pré-remplit
// l'annonce (type, univers, titre, description). Les 4 étapes ne changent pas ; on peut toujours les faire à la main.
export default function RedactionIA({ rediger, iaDisponible, reste: resteInitial, onProposition, onSansIA }: Props) {
  const id = useId();
  const [ouvert, setOuvert] = useState(false);
  const [texte, setTexte] = useState("");
  const [message, setMessage] = useState<string>();
  const [reste, setReste] = useState(resteInitial);
  const [enCours, demarrer] = useTransition();
  const zone = useRef<HTMLTextAreaElement>(null);
  const n = longueur(texte.normalize("NFC"));

  function proposer() {
    if (n < TEXTE_VRAC_MIN) return setMessage(MESSAGES_REDACTION.court);
    if (n > TEXTE_VRAC_MAX) return setMessage(MESSAGES_REDACTION.long);
    setMessage(undefined);
    demarrer(async () => {
      let r: EtatRedaction;
      try {
        r = await rediger(texte);
      } catch {
        r = { ok: false, message: MESSAGES_REDACTION.reseau };
      }
      if (typeof r.reste === "number") setReste(r.reste);
      if (r.ok) onProposition(r.valeurs, r.incomplet);
      else setMessage(r.message);
    });
  }

  return (
    <div className="redaction-ia">
      <button
        type="button"
        aria-expanded={ouvert}
        aria-controls={`${id}-panneau`}
        onClick={() => {
          setOuvert(!ouvert);
          if (!ouvert) requestAnimationFrame(() => zone.current?.focus());
        }}
        className="bouton-ia"
      >
        <span aria-hidden="true">✨</span> Rédiger avec l’IA
        <svg className="chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <div id={`${id}-panneau`} hidden={!ouvert} className="panneau-ia">
        {iaDisponible ? (
          <>
            <div className="champ-bloc">
              <div className="ligne-libelle">
                <label htmlFor={`${id}-texte`} className="libelle">
                  Décris ton annonce en vrac (2 ou 3 phrases)
                </label>
                <span aria-hidden="true" className="compteur" data-depasse={n > TEXTE_VRAC_MAX}>
                  {n} / 1 000
                </span>
              </div>
              <textarea
                ref={zone}
                id={`${id}-texte`}
                rows={4}
                maxLength={TEXTE_VRAC_MAX * 3}
                value={texte}
                onChange={(e) => {
                  setTexte(e.target.value);
                  setMessage(undefined);
                }}
                placeholder="Ex. : Je fais des photos de soirées, j’ai un reflex."
                aria-describedby={`${id}-aide`}
                className="champ champ-texte"
              />
              <p id={`${id}-aide`} className="encart-prive">
                🔒 Tes coordonnées (numéro, email, lien) sont retirées avant l’envoi à l’IA. Tu relis tout avant de publier.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={proposer} disabled={enCours || reste === 0} className="btn btn-contour-feuille">
                {enCours ? "L’IA rédige…" : "Proposer mon annonce"}
              </button>
              <span className="aide-champ">{resteTexte(reste)}</span>
            </div>
            <p aria-live="polite" className="sr-only">
              {enCours ? "L’IA rédige ton annonce, 20 secondes au plus." : ""}
            </p>
            {message ? (
              <div role="alert" className="message-erreur flex-wrap">
                <span>{message}</span>
                {texte.trim() && message !== MESSAGES_REDACTION.court && message !== MESSAGES_REDACTION.long ? (
                  <button type="button" onClick={() => onSansIA(texte)} className="lien-feuille">
                    Garder mon texte comme description
                  </button>
                ) : null}
              </div>
            ) : null}
          </>
        ) : (
          <p className="text-sur-feuille-doux">{MESSAGES_REDACTION.indisponible}</p>
        )}
      </div>
    </div>
  );
}
