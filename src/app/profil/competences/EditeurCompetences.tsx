"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useId, useRef, useState } from "react";
import { COMPETENCES_MAX, COMPETENCE_MAX, erreurCompetence, nettoyerCompetence, type EtatCompetences, type EtatCv } from "../../../lib/competences";
import { LIMITE_CV, MESSAGES_CV_IA, erreurFichierCv } from "../../../lib/cv";

type Analyser = (etat: EtatCv, donnees: FormData) => Promise<EtatCv>;
type Enregistrer = (etat: EtatCompetences, donnees: FormData) => Promise<EtatCompetences>;
type Props = {
  initiales: string[];
  iaDisponible: boolean;
  reste: number | null;
  bienvenue: boolean;
  prenom: string;
  analyser: Analyser;
  enregistrer: Enregistrer;
};

// Ajoute les compétences proposées à la liste, dans les règles (10 au plus, sans doublon)
function fusionner(actuelle: string[], nouvelles: string[]) {
  const resultat = [...actuelle];
  for (const c of nouvelles) if (!erreurCompetence(c, resultat)) resultat.push(c);
  return resultat;
}

const resteTexte = (n: number | null | undefined) => {
  if (typeof n !== "number") return "";
  if (n === 0) return "Plus d’analyse possible aujourd’hui : reviens demain.";
  return `Il te reste ${n} analyse${n > 1 ? "s" : ""} aujourd’hui (${LIMITE_CV} par jour).`;
};

// Écran « Tes compétences » (D1-D3) : l'IA propose depuis le CV (marquées ✨), l'étudiant relit, retire, ajoute
// à la main, puis valide. Rien n'est enregistré avant « Valider mes compétences ».
export default function EditeurCompetences({ initiales, iaDisponible, reste, bienvenue, prenom, analyser, enregistrer }: Props) {
  const id = useId();
  const [liste, setListe] = useState<string[]>(initiales);
  const [proposees, setProposees] = useState<string[]>([]);
  const [saisie, setSaisie] = useState("");
  const [erreurSaisie, setErreurSaisie] = useState<string>();
  const [erreurFichier, setErreurFichier] = useState<string>();
  const [nomFichier, setNomFichier] = useState<string>();
  const [annonceListe, setAnnonceListe] = useState("");
  const champ = useRef<HTMLInputElement>(null);
  const encartIA = useRef<HTMLParagraphElement>(null);
  const reponduCv = useRef(false);

  const [etatCv, envoyerCv, analyseEnCours] = useActionState<EtatCv, FormData>(
    async (precedent, donnees) => {
      let r: EtatCv;
      try {
        r = await analyser(precedent, donnees);
      } catch {
        // Serveur injoignable (réseau coupé) : on l'explique, la saisie à la main reste possible
        r = { statut: "erreur", message: MESSAGES_CV_IA.reseau, reste: precedent.reste };
      }
      if (r.statut === "propose") {
        setListe((actuelle) => fusionner(actuelle, r.competences));
        setProposees(r.competences);
      }
      reponduCv.current = true;
      return r;
    },
    { statut: "repos", reste },
  );

  const [etat, envoyer, enregistrement] = useActionState<EtatCompetences, FormData>(async (precedent, donnees) => {
    try {
      return await enregistrer(precedent, donnees);
    } catch {
      return { statut: "saisie", erreur: MESSAGES_CV_IA.reseau };
    }
  }, { statut: "saisie" });

  // Proposition de l'IA reçue : le curseur va sur l'encart qui explique la relecture (lu par les lecteurs d'écran)
  useEffect(() => {
    if (reponduCv.current && etatCv.statut === "propose") encartIA.current?.focus();
  }, [etatCv]);

  function ajouter() {
    const competence = nettoyerCompetence(saisie);
    const erreur = erreurCompetence(competence, liste);
    if (erreur) {
      setErreurSaisie(erreur);
      return;
    }
    setListe([...liste, competence]);
    setSaisie("");
    setErreurSaisie(undefined);
    setAnnonceListe(`${competence} ajoutée. ${liste.length + 1} sur ${COMPETENCES_MAX}.`);
    champ.current?.focus();
  }

  function retirer(competence: string) {
    setListe(liste.filter((c) => c !== competence));
    setAnnonceListe(`${competence} retirée.`);
    champ.current?.focus();
  }

  function analyserCv(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulaire = e.currentTarget;
    const fichier = (formulaire.elements.namedItem("cv") as HTMLInputElement | null)?.files?.[0] ?? null;
    const erreur = erreurFichierCv(fichier);
    setErreurFichier(erreur);
    if (erreur) return;
    const donnees = new FormData(formulaire);
    startTransition(() => envoyerCv(donnees));
  }

  const resteAffiche = etatCv.reste !== undefined ? etatCv.reste : reste;
  const plein = liste.length >= COMPETENCES_MAX;
  const suite = bienvenue ? "/accueil" : "/profil";

  return (
    <div className="grille-competences">
      {bienvenue ? (
        <section className="carte-profil carte-large carte-bienvenue apparition" aria-labelledby={`${id}-bienvenue`}>
          <h2 id={`${id}-bienvenue`} className="titre-section-feuille">
            Bienvenue {prenom} 👋
          </h2>
          <p>Dernière étape, facultative : dis ce que tu sais faire. Tes compétences aident les autres étudiants à te trouver. Tu pourras les changer quand tu veux, dans ton profil.</p>
        </section>
      ) : null}

      <section aria-labelledby={`${id}-cv-titre`} className="carte-profil carte-cv apparition apparition-2">
        <h2 id={`${id}-cv-titre`} className="titre-section-feuille">
          Depuis ton CV <span className="pastille-ia">✨ IA</span>
        </h2>
        {iaDisponible ? (
          <form onSubmit={analyserCv} noValidate className="flex flex-col gap-3">
            <div className="champ-bloc">
              <label htmlFor={`${id}-cv`} className="libelle">
                Ton CV (PDF, 4 Mo au plus)
              </label>
              {/* Le champ du navigateur, invisible, couvre la zone : un clic ou Entrée l'ouvre. Le texte, lui, reste
                  en français quel que soit le navigateur (« Choose File » sinon). */}
              <div className="zone-fichier" data-choisi={nomFichier ? true : undefined}>
                <input
                  id={`${id}-cv`}
                  name="cv"
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => {
                    const fichier = e.target.files?.[0];
                    setNomFichier(fichier?.name);
                    setErreurFichier(fichier ? erreurFichierCv(fichier) : undefined);
                  }}
                  aria-invalid={Boolean(erreurFichier)}
                  aria-describedby={`${id}-cv-aide${erreurFichier ? ` ${id}-cv-erreur` : ""}`}
                  className="fichier-natif"
                />
                <span aria-hidden="true" className="zone-fichier-texte">
                  <span className="zone-fichier-icone">📄</span>
                  <span className="min-w-0 truncate">{nomFichier ?? "Choisir mon CV"}</span>
                </span>
              </div>
              {erreurFichier ? (
                <p id={`${id}-cv-erreur`} className="erreur-champ">
                  {erreurFichier}
                </p>
              ) : null}
            </div>
            <p id={`${id}-cv-aide`} className="encart-prive">
              🔒 Ton CV est lu par l’IA d’Anthropic, puis oublié : il n’est jamais enregistré. Seules les compétences que tu valides apparaissent sur ton profil.
            </p>
            <button type="submit" disabled={analyseEnCours || resteAffiche === 0} className="btn btn-contour-feuille self-start" aria-describedby={`${id}-reste`}>
              {analyseEnCours ? "Analyse en cours…" : "Analyser mon CV"}
            </button>
            <p id={`${id}-reste`} className="aide-champ">
              {resteTexte(resteAffiche)}
            </p>
            <p aria-live="polite" className="sr-only">
              {analyseEnCours ? "Analyse de ton CV en cours, 20 secondes au plus." : ""}
            </p>
            {etatCv.statut === "erreur" ? (
              <p role="alert" className="message-erreur">
                {etatCv.message}
              </p>
            ) : null}
          </form>
        ) : (
          <p className="text-sur-feuille-doux">L’analyse de ton CV par l’IA arrive bientôt. En attendant, ajoute tes compétences à la main : c’est rapide.</p>
        )}
      </section>

      <section aria-labelledby={`${id}-liste-titre`} className="carte-profil carte-liste apparition apparition-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id={`${id}-liste-titre`} className="titre-section-feuille">
            Tes compétences
          </h2>
          <span className="compteur" data-depasse={plein}>
            {liste.length} / {COMPETENCES_MAX}
          </span>
        </div>

        {etatCv.statut === "propose" ? (
          <p ref={encartIA} tabIndex={-1} role="status" className="encart-ia">
            ✨ L’IA te propose {etatCv.competences.length} compétence{etatCv.competences.length > 1 ? "s" : ""} (marquées ✨). Relis-les : retire celles qui ne te correspondent pas, ajoute ce qui manque, puis valide.
          </p>
        ) : null}

        {liste.length === 0 ? (
          <p className="text-sur-feuille-doux">Aucune compétence pour l’instant. Exemples : Photo de soirée, Montage vidéo, Anglais courant.</p>
        ) : (
          <ul className="puces-competences" aria-label="Tes compétences">
            {liste.map((c) => {
              const ia = proposees.includes(c);
              return (
                <li key={c} className="puce-competence" data-ia={ia || undefined}>
                  {ia ? <span aria-hidden="true">✨</span> : null}
                  <span>{c}</span>
                  {ia ? <span className="sr-only"> (proposée par l’IA)</span> : null}
                  <button type="button" onClick={() => retirer(c)} className="puce-retirer" aria-label={`Retirer ${c}`}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                      <path d="M6 6l12 12M18 6 6 18" />
                    </svg>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="champ-bloc">
          <label htmlFor={`${id}-ajout`} className="libelle">
            Ajouter une compétence
          </label>
          <div className="ligne-ajout">
            <input
              ref={champ}
              id={`${id}-ajout`}
              type="text"
              autoComplete="off"
              maxLength={COMPETENCE_MAX * 3}
              placeholder="Ex. : Retouche photo"
              value={saisie}
              onChange={(e) => {
                setSaisie(e.target.value);
                setErreurSaisie(undefined);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  ajouter();
                }
              }}
              aria-invalid={Boolean(erreurSaisie)}
              aria-describedby={`${id}-ajout-aide`}
              disabled={plein}
              className="champ"
            />
            <button type="button" onClick={ajouter} disabled={plein} className="btn btn-contour-feuille">
              Ajouter
            </button>
          </div>
          <p id={`${id}-ajout-aide`} className={erreurSaisie ? "erreur-champ" : "aide-champ"}>
            {erreurSaisie ?? (plein ? `${COMPETENCES_MAX} compétences au plus : retires-en une pour en ajouter une autre.` : `${COMPETENCE_MAX} caractères au plus, jamais de coordonnées : ton profil est public.`)}
          </p>
        </div>
        <p aria-live="polite" className="sr-only">
          {annonceListe}
        </p>
      </section>

      <form
        action={envoyer}
        onSubmit={(e) => {
          e.preventDefault();
          const donnees = new FormData(e.currentTarget);
          startTransition(() => envoyer(donnees));
        }}
        className="actions-competences carte-large"
      >
        {liste.map((c) => (
          <input key={c} type="hidden" name="competence" value={c} />
        ))}
        <input type="hidden" name="suite" value={suite} />
        {etat.erreur ? (
          <p role="alert" className="message-erreur w-full">
            {etat.erreur}
          </p>
        ) : null}
        <button type="submit" disabled={enregistrement} className="btn btn-citron">
          {enregistrement ? "Enregistrement…" : "Valider mes compétences"}
        </button>
        <Link href={suite} className="btn btn-contour-feuille">
          {bienvenue ? "Passer" : "Annuler"}
        </Link>
      </form>
    </div>
  );
}
