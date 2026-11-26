"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useId, useRef, useState } from "react";
import CarteUnivers from "../../../components/CarteUnivers";
import IconeCategorie from "../../../components/IconeCategorie";
import Objets3D from "../../../components/Objets3D";
import { OBJET_DE_CATEGORIE } from "../../../components/objets-noms";
import { CATEGORIES, DESCRIPTIONS_UNIVERS, DESCRIPTION_MAX, TITRE_MAX, TYPES_ANNONCE, UNIVERS_MAX, nomUnivers, type Categorie } from "../../../lib/annonces";
import { annonceLimite, longueur, validerAnnonce, type ChampsAnnonce, type EtatPublication } from "../../../lib/publier";
import type { EtatRedaction } from "../../../lib/redaction";
import RedactionIA from "./RedactionIA";

type Action = (etat: EtatPublication, donnees: FormData) => Promise<EtatPublication>;
type Etape = 1 | 2 | 3 | 4;

const MESSAGE_RESEAU = "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.";
const TITRES: Record<Etape, string> = {
  1: "Tu proposes ou tu cherches ?",
  2: "Dans quel univers ?",
  3: "Raconte-nous tout",
  4: "Prêt à publier ?",
};
const TYPES: Record<string, { emoji: string; texte: string }> = {
  propose: { emoji: "🙌", texte: "Un talent ou un coup de main que tu offres." },
  cherche: { emoji: "🔎", texte: "Un service, une coloc, un covoit’ : ce dont tu as besoin." },
};
const UNIVERS = DESCRIPTIONS_UNIVERS;
const nombre = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

// Publier une annonce en 4 étapes plein écran (B2, refonte du 02/11) : type, univers, texte avec la carte qui
// se remplit, puis l'aperçu et « Publier ». Les mêmes règles qu'avant (validerAnnonce), revérifiées sur le
// serveur et dans la base ; une erreur du serveur ramène à l'étape concernée.
type IA = { rediger: (texte: string) => Promise<EtatRedaction>; reste: number | null };

export default function ParcoursPublier({ action, prenom = "Toi", campus, ia }: { action: Action; prenom?: string; campus?: string; ia?: IA }) {
  const [saisie, setSaisie] = useState<ChampsAnnonce>({ type: "", categorie: "", titre: "", description: "", univers: "" });
  const [etape, setEtape] = useState<Etape>(1);
  const [sens, setSens] = useState<"avant" | "arriere">("avant");
  const [quittes, setQuittes] = useState<Set<"titre" | "description">>(new Set());
  const [modifies, setModifies] = useState<Set<keyof ChampsAnnonce>>(new Set());
  // Lot D : l'annonce a été pré-remplie par l'IA (l'encart le rappelle jusqu'à la publication)
  const [parIA, setParIA] = useState(false);
  const [etat, envoyer, enCours] = useActionState<EtatPublication, FormData>(
    async (precedent, donnees) => {
      let r: EtatPublication;
      try {
        r = await action(precedent, donnees);
      } catch {
        // Serveur injoignable (réseau coupé) : la saisie est gardée, et on l'explique
        r = { statut: "saisie", message: MESSAGE_RESEAU };
      }
      if (r.valeurs) setSaisie(r.valeurs);
      setModifies(new Set());
      // Une erreur du serveur ramène à l'étape du champ concerné (on revient toujours en arrière depuis l'aperçu)
      const cible: Etape | undefined = r.erreurs?.type ? 1 : r.erreurs?.categorie || r.erreurs?.univers ? 2 : r.erreurs?.titre || r.erreurs?.description ? 3 : undefined;
      if (cible) {
        setSens("arriere");
        setEtape(cible);
      }
      return r;
    },
    { statut: "saisie" },
  );
  const id = useId();
  const titreEtape = useRef<HTMLHeadingElement>(null);
  const premierRendu = useRef(true);

  // À chaque étape, le curseur va sur son titre (lu par les lecteurs d'écran)
  useEffect(() => {
    if (premierRendu.current) {
      premierRendu.current = false;
      return;
    }
    titreEtape.current?.focus();
  }, [etape]);

  function aller(cible: Etape) {
    setSens(cible > etape ? "avant" : "arriere");
    setEtape(cible);
  }

  const verifie = validerAnnonce(saisie);
  // Erreur affichée : celle du serveur jusqu'à la prochaine modification du champ, sinon celle de l'écran en quittant le champ
  const serveur = (nom: keyof ChampsAnnonce) => (modifies.has(nom) ? undefined : etat.erreurs?.[nom]);
  const erreur = (nom: "titre" | "description") => serveur(nom) ?? (quittes.has(nom) ? verifie.erreurs[nom] : undefined);
  const changer = (nom: keyof ChampsAnnonce, valeur: string) => {
    setSaisie((s) => ({ ...s, [nom]: valeur }));
    setModifies((m) => (m.has(nom) ? m : new Set(m).add(nom)));
  };
  const choisir = (nom: "type" | "categorie", valeur: string, suite: Etape) => {
    changer(nom, valeur);
    // Un univers libre n'existe que sous « Autre »
    if (nom === "categorie" && valeur !== "autre") changer("univers", "");
    setSens("avant");
    setEtape(suite);
  };
  const erreurUnivers = serveur("univers") ?? (saisie.univers?.trim() ? verifie.erreurs.univers : undefined);
  const continuerTexte = () => {
    setQuittes(new Set(["titre", "description"]));
    if (!verifie.erreurs.titre && !verifie.erreurs.description) aller(4);
  };
  // IA de rédaction : la proposition remplit le parcours, puis on va à l'aperçu (ou à l'étape d'un champ resté vide)
  const recevoirProposition = (valeurs: ChampsAnnonce, incomplet: boolean) => {
    setSaisie(valeurs);
    setModifies(new Set(["type", "categorie", "titre", "description"]));
    setQuittes(new Set(["titre", "description"]));
    setParIA(true);
    setSens("avant");
    setEtape(!incomplet ? 4 : !valeurs.type ? 1 : !valeurs.categorie ? 2 : 3);
  };
  const garderTexte = (texte: string) => changer("description", texte.trim());
  const categorie = CATEGORIES.find((c) => c.id === saisie.categorie);
  const heros = (taille: number) => (
    <Objets3D objets={[{ nom: categorie ? OBJET_DE_CATEGORIE[categorie.id] : "piece", x: 0, y: 0, taille }]} className="parcours-objet">
      <IconeCategorie categorie={(categorie?.id ?? "autre") as Categorie} taille={86} className="icone-heros" />
    </Objets3D>
  );
  const carte = (taille: number) => (
    <CarteUnivers
      type={saisie.type}
      categorie={saisie.categorie}
      univers={verifie.erreurs.univers ? undefined : verifie.valeurs.univers}
      titre={saisie.titre.trim()}
      description={saisie.description.trim()}
      prenom={prenom}
      quand="à l’instant"
      titreVide="Ton titre apparaîtra ici"
      descriptionVide="Et ta description, juste là."
      heros={heros(taille)}
    />
  );

  return (
    <form
      action={envoyer}
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        startTransition(() => envoyer(d));
      }}
      noValidate
      className="parcours"
      data-univers={categorie?.id ?? "aucun"}
    >
      {/* Les quatre réponses partent ensemble, quelle que soit l'étape affichée */}
      <input type="hidden" name="type" value={saisie.type} />
      <input type="hidden" name="categorie" value={saisie.categorie} />
      <input type="hidden" name="titre" value={saisie.titre} />
      <input type="hidden" name="description" value={saisie.description} />
      <input type="hidden" name="univers" value={saisie.categorie === "autre" ? (saisie.univers ?? "") : ""} />

      <div className="parcours-progression" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} data-fait={n <= etape} />
        ))}
      </div>
      <p className="sr-only" aria-live="polite">
        {`Étape ${etape} sur 4 : ${TITRES[etape]}`}
      </p>

      <section key={etape} className="parcours-etape" data-sens={sens} aria-labelledby={`${id}-titre`}>
        <p className="parcours-numero">Étape {etape} sur 4</p>
        <h1 id={`${id}-titre`} ref={titreEtape} tabIndex={-1} className="parcours-titre">
          {TITRES[etape]}
        </h1>

        {etat.message ? (
          <p role="alert" className="message-erreur">
            {etat.message}
          </p>
        ) : null}
        {etape === 1 && serveur("type") ? (
          <p role="alert" className="message-erreur">
            {serveur("type")}
          </p>
        ) : null}
        {etape === 2 && serveur("categorie") ? (
          <p role="alert" className="message-erreur">
            {serveur("categorie")}
          </p>
        ) : null}

        {parIA ? (
          <p role="status" className="encart-ia">
            ✨ L’IA a pré-rempli ton annonce : relis-la et corrige ce qui ne va pas avant de publier.
          </p>
        ) : null}

        {etape === 1 && ia ? <RedactionIA rediger={ia.rediger} reste={ia.reste} onProposition={recevoirProposition} onSansIA={garderTexte} /> : null}

        {etape === 1 ? (
          <div className="choix-types">
            {TYPES_ANNONCE.map((t) => (
              <button key={t.id} type="button" aria-pressed={saisie.type === t.id} onClick={() => choisir("type", t.id, 2)} className="carte-type" data-type={t.id}>
                <span className="carte-type-emoji" aria-hidden="true">
                  {TYPES[t.id].emoji}
                </span>
                <span className="carte-type-titre">{t.libelle}</span>
                <span className="carte-type-texte">{TYPES[t.id].texte}</span>
              </button>
            ))}
          </div>
        ) : null}

        {etape === 2 ? (
          <div className="choix-univers">
            {CATEGORIES.map((c, i) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={saisie.categorie === c.id}
                onClick={() => choisir("categorie", c.id, c.id === "autre" ? 2 : 3)}
                className="tuile-univers fond-univers"
                data-univers={c.id}
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <IconeCategorie categorie={c.id} taille={44} className="tuile-icone" />
                <span className="tuile-nom">{c.libelle.replace("/", "/\u200B")}</span>
                <span className="tuile-texte">{c.id === "autre" ? "Crée ton univers" : UNIVERS[c.id]}</span>
              </button>
            ))}
          </div>
        ) : null}

        {/* Univers libre (26/11) : sous « Autre », chacun nomme son univers (Musique, Cuisine, Langues…) */}
        {etape === 2 && saisie.categorie === "autre" ? (
          <div className="univers-libre">
            <div className="champ-bloc">
              <label htmlFor={`${id}-u`} className="libelle">
                Ton univers <span className="font-normal">(facultatif)</span>
              </label>
              <input
                id={`${id}-u`}
                type="text"
                autoComplete="off"
                maxLength={UNIVERS_MAX * 3}
                placeholder="Ex. : Musique, Cuisine, Langues"
                value={saisie.univers ?? ""}
                onChange={(e) => changer("univers", e.target.value)}
                aria-invalid={Boolean(erreurUnivers)}
                aria-describedby={`${id}-ua${erreurUnivers ? ` ${id}-ue` : ""}`}
                className="champ"
              />
              <p id={`${id}-ua`} className="aide-champ">
                Les étudiants pourront le retrouver dans les filtres. Laisse vide pour « Autre ».
              </p>
              {erreurUnivers ? (
                <p id={`${id}-ue`} className="erreur-champ">
                  {erreurUnivers}
                </p>
              ) : null}
            </div>
            <button type="button" onClick={() => !verifie.erreurs.univers && aller(3)} className="btn btn-citron self-start" data-pret={!verifie.erreurs.univers}>
              Continuer →
            </button>
          </div>
        ) : null}

        {etape === 3 ? (
          <div className="parcours-texte">
            <div className="parcours-champs">
              <div className="champ-bloc">
                <div className="ligne-libelle">
                  <label htmlFor={`${id}-t`} className="libelle">
                    Titre
                  </label>
                  <span aria-hidden="true" className="compteur" data-depasse={longueur(saisie.titre) > TITRE_MAX}>
                    {longueur(saisie.titre.normalize("NFC"))} / {TITRE_MAX}
                  </span>
                </div>
                <input
                  id={`${id}-t`}
                  type="text"
                  autoComplete="off"
                  maxLength={TITRE_MAX * 3}
                  placeholder="Ex. : Je retouche tes photos de soirée"
                  value={saisie.titre}
                  onChange={(e) => changer("titre", e.target.value)}
                  onBlur={() => saisie.titre.trim() && setQuittes((q) => new Set(q).add("titre"))}
                  aria-invalid={Boolean(erreur("titre"))}
                  aria-describedby={erreur("titre") ? `${id}-te` : undefined}
                  className="champ champ-grand"
                />
                {erreur("titre") ? (
                  <p id={`${id}-te`} className="erreur-champ">
                    {erreur("titre")}
                  </p>
                ) : null}
              </div>
              <div className="champ-bloc">
                <div className="ligne-libelle">
                  <label htmlFor={`${id}-d`} className="libelle">
                    Description
                  </label>
                  <span aria-hidden="true" className="compteur" data-depasse={longueur(saisie.description) > DESCRIPTION_MAX}>
                    {nombre(longueur(saisie.description.normalize("NFC")))} / {nombre(DESCRIPTION_MAX)}
                  </span>
                </div>
                <textarea
                  id={`${id}-d`}
                  rows={6}
                  maxLength={DESCRIPTION_MAX * 3}
                  placeholder="Quoi, quand, comment… 20 caractères au moins."
                  value={saisie.description}
                  onChange={(e) => changer("description", e.target.value)}
                  onBlur={() => saisie.description.trim() && setQuittes((q) => new Set(q).add("description"))}
                  aria-invalid={Boolean(erreur("description"))}
                  aria-describedby={`${id}-prive${erreur("description") ? ` ${id}-de` : ""}`}
                  className="champ champ-texte"
                />
                <p id={`${id}-prive`} className="encart-prive">
                  🔒 Pas de coordonnées dans l’annonce : elles ne sont partagées qu’après ton accord.
                </p>
                {erreur("description") ? (
                  <p id={`${id}-de`} className="erreur-champ">
                    {erreur("description")}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="parcours-carte" aria-hidden="true">
              {carte(0.62)}
            </div>
            {/* Limite approchée ou dépassée : annoncée sans interrompre */}
            <p aria-live="polite" className="sr-only">
              {[annonceLimite("Titre", longueur(saisie.titre.normalize("NFC")), TITRE_MAX), annonceLimite("Description", longueur(saisie.description.normalize("NFC")), DESCRIPTION_MAX)].filter(Boolean).join(" ")}
            </p>
          </div>
        ) : null}

        {etape === 4 ? (
          <div className="parcours-final">
            <div className="parcours-carte parcours-carte-finale" aria-hidden="true">
              {carte(0.66)}
            </div>
            <div className="parcours-recap">
              <p>{campus ? `Voilà ce que verront les étudiants de l’ESP, campus de ${campus}.` : "Voilà ce que verra le campus."} Un détail à changer ?</p>
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={() => aller(1)} className="pastille-modifier">
                  ✏️ {TYPES_ANNONCE.find((t) => t.id === saisie.type)?.libelle}
                </button>
                <button type="button" onClick={() => aller(2)} className="pastille-modifier">
                  ✏️ {nomUnivers(saisie.categorie, verifie.erreurs.univers ? null : verifie.valeurs.univers)}
                </button>
                <button type="button" onClick={() => aller(3)} className="pastille-modifier">
                  ✏️ Le texte
                </button>
              </div>
              <button type="submit" disabled={enCours} data-pret={verifie.valide} className="btn btn-citron btn-geant">
                {enCours ? "Publication…" : "Publier mon annonce"}
                {enCours ? null : <span aria-hidden="true">🚀</span>}
              </button>
              <p aria-live="polite" className="sr-only">
                {enCours ? "Publication de ton annonce en cours…" : ""}
              </p>
            </div>
          </div>
        ) : null}
      </section>

      <div className="parcours-pied">
        {etape > 1 ? (
          <button type="button" onClick={() => aller((etape - 1) as Etape)} className="btn btn-contour-feuille">
            ← Retour
          </button>
        ) : (
          <Link href="/annonces" className="btn btn-contour-feuille">
            Annuler
          </Link>
        )}
        {etape === 3 ? (
          <button type="button" onClick={continuerTexte} className="btn btn-citron" data-pret={!verifie.erreurs.titre && !verifie.erreurs.description}>
            Voir l’aperçu →
          </button>
        ) : null}
      </div>
    </form>
  );
}
