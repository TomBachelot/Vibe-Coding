import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import CadreAppli from "../../components/CadreAppli";
import ObjetUnivers from "../../components/ObjetUnivers";
import { CATEGORIES, nomUnivers, TYPES_ANNONCE, type Categorie } from "../../lib/annonces";
import { libelleCampus } from "../../lib/campus";
import { lireSession } from "../../lib/session";
import { libelleMotif, SEUIL_MASQUAGE } from "../../lib/signalement";
import { ilYa } from "../../lib/temps";
import { moderer } from "./actions";
import { lireAnnoncesSignalees, suisModerateur } from "./lire";

export const metadata: Metadata = { title: "Modération", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const FAIT: Record<string, string> = {
  retablir: "Annonce rétablie : elle est de retour dans la liste, ses signalements sont traités.",
  masquer: "Annonce masquée : elle n’apparaît plus dans la liste.",
  supprimer: "Annonce supprimée, avec ses demandes et ses signalements.",
};
const ERREURS: Record<string, string> = {
  doublon: "Impossible de rétablir : l’auteur a déjà une annonce ouverte identique.",
  limite: "Impossible de rétablir : l’auteur a déjà 10 annonces ouvertes.",
  refus: "La base a refusé cette décision.",
  reseau: "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.",
  decision: "Décision inconnue.",
};

// F6 : l'écran de modération, pour le seul modérateur (Tom). Tout autre compte voit « introuvable », et la base
// refuse de toute façon de lui donner la liste ou d'appliquer une décision.
export default function Page({ searchParams }: Props) {
  return (
    <CadreAppli titre="Modération" sousTitre="Les annonces signalées par les élèves, et celles masquées en attente de ta décision.">
      <Suspense fallback={<p role="status" className="text-[15px] text-sur-feuille-doux">Chargement des signalements…</p>}>
        <Moderation searchParams={searchParams} />
      </Suspense>
    </CadreAppli>
  );
}

async function Moderation({ searchParams }: Props) {
  const session = await lireSession();
  if (!session) redirect(`/connexion?suite=${encodeURIComponent("/moderation")}`);
  const [recherche, moderateur] = await Promise.all([searchParams, suisModerateur()]);
  if (!moderateur) {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="titre-annonce">Page introuvable</h2>
        <p className="text-sur-feuille-doux">Cette page est réservée à la modération.</p>
        <Link href="/annonces" className="lien-feuille self-start">
          Voir les annonces
        </Link>
      </div>
    );
  }

  const liste = await lireAnnoncesSignalees();
  const fait = typeof recherche.fait === "string" ? FAIT[recherche.fait] : undefined;
  const erreur = typeof recherche.erreur === "string" ? ERREURS[recherche.erreur] : undefined;

  return (
    <div className="moderation">
      {fait ? (
        <p role="status" className="message-ok">
          {fait}
        </p>
      ) : null}
      {erreur ? (
        <p role="alert" className="message-erreur">
          {erreur}
        </p>
      ) : null}
      <p className="text-[15px] text-sur-feuille-doux">
        À {SEUIL_MASQUAGE} signalements de comptes différents, une annonce est masquée d’office. Rétablir la remet dans la liste (il faudra 3 nouveaux signalements pour la masquer à nouveau) ; supprimer l’efface avec ses demandes.
      </p>
      {!liste ? (
        <p role="alert" className="message-erreur">
          Impossible de charger les signalements : vérifie ta connexion, puis recharge la page.
        </p>
      ) : liste.length === 0 ? (
        <div className="etat-vide-simple">
          <ObjetUnivers univers="autre" taille="96px" className="moderation-vide-objet" />
          <p className="titre-annonce text-[26px]">Rien à modérer</p>
          <p className="text-sur-feuille-doux">Aucune annonce n’est signalée pour l’instant.</p>
        </div>
      ) : (
        <ul className="liste-moderation" aria-label="Annonces à modérer">
          {liste.map((a) => {
            const categorie = (CATEGORIES.find((c) => c.id === a.categorie)?.id ?? "autre") as Categorie;
            return (
              <li key={a.annonce}>
                <article className="carte-moderation" data-statut={a.statut}>
                  <div className="carte-moderation-tete">
                    <ObjetUnivers univers={categorie} taille="48px" className="carte-moderation-objet" />
                    <div className="flex min-w-0 flex-col gap-1">
                      <p className="volet-titre">
                        {a.statut === "masquee" ? "Masquée" : "Signalée"} · {a.signalements} signalement{a.signalements > 1 ? "s" : ""}
                      </p>
                      <h2 className="titre-ligne">{a.titre}</h2>
                      <p className="texte-ligne doux">
                        {TYPES_ANNONCE.find((t) => t.id === a.type)?.libelle} · {nomUnivers(a.categorie, a.univers)} · {a.prenom_auteur}
                        {a.campus ? ` · ${libelleCampus(a.campus)}` : ""}
                        {a.dernier ? ` · ${ilYa(new Date(a.dernier))}` : ""}
                      </p>
                    </div>
                  </div>
                  <p className="texte-annonce carte-moderation-texte">{a.description}</p>
                  {a.motifs.length ? (
                    <p className="text-[15px]">
                      <span className="font-semibold">Motifs : </span>
                      {a.motifs.map(libelleMotif).join(", ")}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-3">
                    {a.statut === "masquee" ? (
                      <Decision annonce={a.annonce} decision="retablir" libelle="Rétablir" style="btn-citron" />
                    ) : (
                      <Decision annonce={a.annonce} decision="masquer" libelle="Masquer" style="btn-contour-feuille" />
                    )}
                    {a.statut === "masquee" ? null : <Decision annonce={a.annonce} decision="retablir" libelle="Ignorer les signalements" style="btn-contour-feuille" />}
                    <Decision annonce={a.annonce} decision="supprimer" libelle="Supprimer" style="btn-danger" />
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Decision({ annonce, decision, libelle, style }: { annonce: string; decision: string; libelle: string; style: string }) {
  return (
    <form action={moderer}>
      <input type="hidden" name="annonce" value={annonce} />
      <input type="hidden" name="decision" value={decision} />
      <button type="submit" className={`btn ${style}`}>
        {libelle}
      </button>
    </form>
  );
}
