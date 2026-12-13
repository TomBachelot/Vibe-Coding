import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import CadreAppli from "../../components/CadreAppli";
import CarteCampus from "../../components/CarteCampus";
import CarteEtape from "../../components/accueil/CarteEtape";
import CarrouselUnivers from "../../components/accueil/CarrouselUnivers";
import Diapos from "../../components/accueil/Diapos";
import EffetsCampus from "../../components/accueil/EffetsCampus";
import EffetsHeros from "../../components/accueil/EffetsHeros";
import { BentoUnivers, ScenesIA, ScenesProtections } from "../../components/accueil/Scenes";
import Mouvements from "../../components/accueil/Mouvements";
import VideoFond from "../../components/accueil/VideoFond";
import { ETAPES } from "../../components/etapes";
import { CATEGORIES, TYPES_ANNONCE, nomUnivers, type Categorie } from "../../lib/annonces";
import { CAMPUS, libelleCampus } from "../../lib/campus";
import { lireMonCampus } from "../../lib/mon-campus";
import { lireSession } from "../../lib/session";
import { ilYa } from "../../lib/temps";
import { lireAnnonces, lireUniversLibres } from "../annonces/lire-liste";

export const metadata: Metadata = {
  title: "Accueil",
  description: "Trokéo, l’entraide des étudiants de l’ESP : propose ce que tu sais faire, trouve ce dont tu as besoin sur ton campus.",
};

const FLECHE = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14" />
    <path d="m13 6 6 6-6 6" />
  </svg>
);

const FAQ = [
  {
    q: "Qui peut s’inscrire ?",
    r: "Les étudiants de l’ESP, avec leur adresse de l’école : @mail-esp.com ou @mail-esd.com. Le compte s’active d’un clic sur le lien reçu par email.",
  },
  {
    q: "C’est gratuit ?",
    r: "Oui, entièrement, et sans publicité. Trokéo ne gère aucun paiement : vous vous mettez d’accord entre vous (un talent contre un autre, un coup de main…).",
  },
  {
    q: "Quand mes coordonnées sont-elles visibles ?",
    r: "Seulement quand tu acceptes une demande de contact, ou quand la tienne est acceptée : l’autre personne voit alors ton email, et ton téléphone si tu l’as indiqué.",
  },
  {
    q: "Pourquoi je ne vois que mon campus ?",
    r: "Trokéo relie les étudiants d’un même campus, pour échanger en vrai. Tu choisis ton campus en créant ton compte, et tu peux en changer dans ton profil.",
  },
  {
    q: "Que fait l’IA de mon CV ?",
    r: "Elle en tire des compétences, que tu relis avant de valider. Ton CV est lu puis oublié : il n’est jamais enregistré. Rien n’est publié sans ton clic.",
  },
  {
    q: "Comment supprimer mon compte ?",
    r: "Dans Mon profil, « Supprimer mon compte » efface aussitôt ton profil, tes coordonnées, tes annonces et tes demandes.",
  },
];

// Titre qui apparaît mot par mot (chaque mot monte, l'un après l'autre). Le texte reste identique pour les lecteurs
// d'écran : les espaces sont de vrais espaces, posés entre les mots et jamais à l'intérieur d'un mot animé.
function Mots({ texte }: { texte: string }) {
  return (
    <>
      {texte.split(" ").flatMap((mot, i) => [
        i > 0 ? " " : null,
        <span key={i} className="mot-masque">
      <span className="mot" style={{ "--i": i } as React.CSSProperties}>
        {mot}
      </span>
        </span>,
      ])}
    </>
  );
}

// Étiquettes éditoriales des coins d'une partie (« 03 / Comment ça marche », à droite un repère). Le numéro est
// compté par la page (compteur CSS) : il suit les parties réellement affichées, avec ou sans compte.
function Etiquettes({ nom, droite }: { nom: string; droite?: string }) {
  return (
    <div aria-hidden="true" className="dia-etiquettes">
      <span className="dia-num">{nom}</span>
      <span>{droite ?? "Trokéo · ESP"}</span>
    </div>
  );
}

// Accueil complet en plein écran (26/11, ton choix) : chaque partie occupe tout l'écran, avec une lecture simple
// (étiquettes dans les coins, grand titre, un seul sujet). Sur ordinateur, un coup de molette ou une flèche du
// clavier passe à la partie suivante (Diapos.tsx) ; sur téléphone, le défilement normal (12/12). Les titres montent mot par mot et les éléments arrivent l'un après l'autre (Mouvements.tsx) ; rien ne
// bouge si l'appareil demande moins de mouvement. Le premier écran montre une démo réelle de Trokéo.
export default function Page() {
  return (
    <CadreAppli plein>
      <Mouvements />
      <Diapos />
      <CarrouselUnivers />
      <EffetsCampus />
      <EffetsHeros />
      <div className="epure accueil-plein">
        <Suspense fallback={null}>
          <Contenu />
        </Suspense>
      </div>
    </CadreAppli>
  );
}

// Visiteur ou compte (12/12, ta demande) : un visiteur découvre tout Trokéo ; un compte connecté a un accueil à lui,
// seulement le bonjour et le titre, les dernières annonces de son campus et les questions fréquentes.
async function Contenu() {
  const session = await lireSession();
  return session ? <AccueilCompte /> : <AccueilVisiteur />;
}

function AccueilVisiteur() {
  return (
    <>
      <section aria-labelledby="ac-titre" className="dia dia-heros revele" data-ton="entete" data-dia="Trokéo">
        <Etiquettes nom="Trokéo" droite="L’entraide des étudiants de l’ESP" />
        <div className="dia-contenu dia-heros-grille">
          <div className="ep-heros-texte">
            <Suspense fallback={<p className="ep-surtitre">L’entraide des étudiants de l’ESP</p>}>
              <Surtitre />
            </Suspense>
            <h1 id="ac-titre" className="dia-titre dia-titre-geant">
              <Mots texte="Troque tes" /> <em>
                <Mots texte="talents" />
              </em>{" "}
              <Mots texte="avec ton campus." />
            </h1>
            <p className="ep-chapo">Un shooting contre un montage, un site contre des cours d’anglais, une place en coloc ou en covoit’ : propose ce que tu sais faire, trouve ce dont tu as besoin.</p>
            <Suspense fallback={<div className="ep-actions" />}>
              <ActionsHeros />
            </Suspense>
            <p className="ep-promesse">
              <span aria-hidden="true">🔒</span> Tes coordonnées restent cachées jusqu’à ton accord.
            </p>
          </div>
          <div className="ecran-demo">
            <div className="ecran-demo-cadre">
              <div className="ecran-demo-dalle">
                <VideoFond src="/videos/demo-trokeo.mp4" poster="/videos/demo-trokeo.webp" className="ecran-demo-video" etiquette="la démo de Trokéo : parcourir les annonces, puis publier avec l’IA" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="ac-annonces" className="dia revele" data-ton="feuille" data-dia="Annonces">
        <Etiquettes nom="Annonces" />
        <div className="dia-contenu">
          <Suspense
            fallback={
              <div className="ep-entete">
                <h2 id="ac-annonces" className="dia-titre">
                  Les dernières annonces
                </h2>
                <p role="status" className="ep-intro">
                  Chargement des annonces…
                </p>
              </div>
            }
          >
            <DernieresAnnonces />
          </Suspense>
        </div>
      </section>

      <section id="comment-ca-marche" aria-labelledby="ac-etapes" className="dia revele" data-ton="feuille" data-dia="Comment ça marche" data-etapes="3">
        <Etiquettes nom="Comment ça marche" droite="3 étapes" />
        <div className="dia-contenu">
          <div className="ep-entete">
            <h2 id="ac-etapes" className="dia-titre">
              <Mots texte="Comment ça marche ?" />
            </h2>
            <p className="ep-intro">Trois étapes, et tu échanges avec quelqu’un de ton campus. Chaque carte cache son détail.</p>
          </div>
          <ol className="ep-colonnes ep-etapes">
            {ETAPES.map((etape, i) => (
              <CarteEtape key={etape.numero} {...etape} rang={i} />
            ))}
          </ol>
          <p aria-hidden="true" className="dia-indice">
            Fais défiler pour l’étape suivante
          </p>
        </div>
      </section>

      <section aria-labelledby="ac-univers" className="dia revele" data-ton="feuille" data-dia="Univers">
        <Etiquettes nom="Univers" droite="Sans limite" />
        <div className="dia-contenu">
          <div className="ep-entete">
            <h2 id="ac-univers" className="dia-titre">
              <Mots texte="Des univers sans limite" />
            </h2>
            <p className="ep-intro">Sept univers pour commencer, et tous ceux que vous inventez : musique, cuisine, langues… Chaque annonce peut créer le sien.</p>
          </div>
          <Suspense fallback={<BentoUnivers titres={{}} libres={[]} />}>
            <Univers />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="ac-ia" className="dia revele" data-ton="feuille" data-dia="IA">
        <Etiquettes nom="IA" droite="Tu décides" />
        <div className="dia-contenu">
          <div className="ep-entete">
            <h2 id="ac-ia" className="dia-titre">
              <Mots texte="L’IA t’aide, tu décides" />
            </h2>
            <p className="ep-intro">L’IA propose, tu relis : rien n’est enregistré ni envoyé sans ton clic, et elle ne reçoit jamais tes coordonnées.</p>
          </div>
          <ScenesIA />
        </div>
      </section>

      <section aria-labelledby="ac-regles" className="dia revele" data-ton="feuille" data-dia="Protections">
        <Etiquettes nom="Protections" droite="3 règles d’or" />
        <div className="dia-contenu">
          <div className="ep-entete">
            <h2 id="ac-regles" className="dia-titre">
              <Mots texte="Tes protections" />
            </h2>
            <p className="ep-intro">Trois règles d’or, garanties par la base de données elle-même, pas seulement à l’écran.</p>
          </div>
          <ScenesProtections />
        </div>
      </section>

      <section aria-labelledby="ac-faq" className="dia revele" data-ton="feuille" data-dia="Questions">
        <Etiquettes nom="Questions" />
        <div className="dia-contenu dia-faq-grille">
          <div className="ep-entete">
            <h2 id="ac-faq" className="dia-titre">
              <Mots texte="Questions fréquentes" />
            </h2>
            <p className="ep-intro">Tout ce qu’on nous demande, en deux lignes.</p>
          </div>
          <div className="faq ep-faq">
            {FAQ.map((item) => (
              <details key={item.q} className="faq-item">
                <summary className="faq-question">
                  <span>{item.q}</span>
                  <svg className="faq-plus" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </summary>
                <p className="faq-reponse">{item.r}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <AppelFinal />
    </>
  );
}

function AccueilCompte() {
  return (
    <>
      <section aria-labelledby="ac-titre" className="dia dia-heros dia-heros-compte revele" data-ton="entete" data-dia="Trokéo">
        <Etiquettes nom="Trokéo" droite="L’entraide des étudiants de l’ESP" />
        <div className="dia-contenu">
          <div className="ep-heros-texte">
            <Suspense fallback={<p className="ep-surtitre">L’entraide des étudiants de l’ESP</p>}>
              <Surtitre />
            </Suspense>
            <h1 id="ac-titre" className="dia-titre dia-titre-geant">
              <Mots texte="Troque tes" /> <em>
                <Mots texte="talents" />
              </em>{" "}
              <Mots texte="avec ton campus." />
            </h1>
          </div>
        </div>
      </section>
      <section aria-labelledby="ac-annonces" className="dia revele" data-ton="feuille" data-dia="Annonces">
        <Etiquettes nom="Annonces" />
        <div className="dia-contenu">
          <Suspense
            fallback={
              <div className="ep-entete">
                <h2 id="ac-annonces" className="dia-titre">
                  Les dernières annonces
                </h2>
                <p role="status" className="ep-intro">
                  Chargement des annonces…
                </p>
              </div>
            }
          >
            <DernieresAnnonces />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="ac-faq" className="dia revele" data-ton="feuille" data-dia="Questions">
        <Etiquettes nom="Questions" />
        <div className="dia-contenu dia-faq-grille">
          <div className="ep-entete">
            <h2 id="ac-faq" className="dia-titre">
              <Mots texte="Questions fréquentes" />
            </h2>
            <p className="ep-intro">Tout ce qu’on nous demande, en deux lignes.</p>
          </div>
          <div className="faq ep-faq">
            {FAQ.map((item) => (
              <details key={item.q} className="faq-item">
                <summary className="faq-question">
                  <span>{item.q}</span>
                  <svg className="faq-plus" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </summary>
                <p className="faq-reponse">{item.r}</p>
              </details>
            ))}
          </div>
        </div>
        <PiedAccueil />
      </section>
    </>
  );
}

// Au-dessus du titre : bonjour et campus pour un compte, la signature pour un visiteur
async function Surtitre() {
  const session = await lireSession();
  if (!session) return <p className="ep-surtitre">L’entraide des étudiants de l’ESP</p>;
  const campus = await lireMonCampus();
  return (
    <p className="ep-surtitre">
      Salut {session.prenom} <span aria-hidden="true">👋</span>
      {campus.statut === "ok" ? ` · Campus de ${libelleCampus(campus.campus)}` : ""}
    </p>
  );
}

function ActionsHeros() {
  return (
    <div className="ep-actions">
      <Link href="/inscription" className="btn btn-citron">
        Créer mon compte
        {FLECHE}
      </Link>
      <Link href="/annonces" className="btn btn-contour">
        Voir les annonces
      </Link>
      <Link href="/connexion?suite=%2Faccueil" className="btn btn-contour">
        Se connecter
      </Link>
    </div>
  );
}

// En bas du premier écran, pour un compte : trois raccourcis, en simple texte
// Univers en bento : de vrais titres d'annonces ouvertes (le campus du compte, ou tous pour un visiteur) défilent
// dans chaque tuile, et les univers libres les plus utilisés sont proposés ; en cas de panne, des exemples
async function Univers() {
  const [lecture, libres] = await Promise.all([lireAnnonces({ type: null, categorie: null }), lireUniversLibres()]);
  const titres: Record<string, string[]> = {};
  if (lecture.statut === "ok") {
    for (const a of lecture.annonces) {
      const liste = (titres[a.categorie] ??= []);
      // I1 : les annonces d'exemple ne défilent pas ici (pas de place pour leur étiquette)
      if (!a.exemple && liste.length < 3) liste.push(a.titre);
    }
  }
  return <BentoUnivers titres={titres} libres={libres} />;
}

// Les 6 dernières annonces du campus du compte ; un visiteur choisit d'abord son campus
async function DernieresAnnonces() {
  const session = await lireSession();
  if (!session) {
    return (
      <>
        <div className="ep-entete">
      <h2 id="ac-annonces" className="dia-titre">
        <Mots texte="Les annonces de ton campus" />
      </h2>
      <p className="ep-intro">Choisis un campus pour voir ce que ses étudiants proposent et cherchent en ce moment.</p>
        </div>
        <ul className="choix-campus ep-campus" aria-label="Choisir un campus">
      {CAMPUS.map((c, i) => (
        <li key={c.id} style={{ "--rang": i } as React.CSSProperties}>
          <Link href={`/annonces?campus=${c.id}`} className="tuile-campus" data-rang={i}>
            <CarteCampus campus={c.id} libelle={c.libelle} action="Voir les annonces" />
          </Link>
        </li>
      ))}
        </ul>
      </>
    );
  }

  const campus = await lireMonCampus();
  const nom = campus.statut === "ok" ? libelleCampus(campus.campus) : null;
  const lecture = await lireAnnonces({ type: null, categorie: null });
  return (
    <>
      <div className="ep-entete">
        <h2 id="ac-annonces" className="dia-titre">
      <Mots texte={nom ? `Les dernières annonces à ${nom}` : "Les dernières annonces"} />
        </h2>
        <Link href="/annonces" className="lien-feuille">
      Voir toutes les annonces
        </Link>
      </div>
      {lecture.statut === "erreur" ? (
        <div role="alert" className="message-erreur ep-message">
      <span>
        Impossible de charger les annonces : vérifie ta connexion, puis{" "}
        <Link href="/accueil" className="lien-feuille">
          recharge la page
        </Link>
        .
      </span>
        </div>
      ) : lecture.annonces.length === 0 ? (
        <div className="ep-vide">
      <p className="ep-texte">Aucune annonce sur ton campus pour l’instant : lance-toi, la première sera la tienne.</p>
      <Link href="/annonces/publier" className="btn btn-contour-feuille">
        Publier la première annonce
      </Link>
        </div>
      ) : (
        <ul className="ep-annonces" aria-label="Dernières annonces">
      {lecture.annonces.slice(0, 6).map((a, i) => {
        const categorie = (CATEGORIES.find((c) => c.id === a.categorie)?.id ?? "autre") as Categorie;
        const univers = nomUnivers(categorie, a.univers);
        const type = TYPES_ANNONCE.find((t) => t.id === a.type)?.libelle ?? "";
        return (
          <li key={a.id} style={{ "--rang": i } as React.CSSProperties}>
            <article className="ep-annonce" data-univers={categorie}>
              <p className="ep-annonce-univers">
                <span aria-hidden="true" className="ep-point" />
                {univers} · {type}
                {a.exemple ? <span className="pastille-exemple">Exemple</span> : null}
              </p>
              <h3 className="ep-annonce-titre">
                <Link href={`/annonces/${a.id}`} className="lien-carte">
                  <span className="sr-only">Voir l’annonce :</span> {a.titre}
                </Link>
              </h3>
              <p className="ep-annonce-texte">{a.description}</p>
              <p className="ep-annonce-qui">
                {a.profils?.prenom ?? "Un élève"} · {ilYa(new Date(a.cree_le))}
              </p>
            </article>
          </li>
        );
      })}
        </ul>
      )}
    </>
  );
}

// Le dernier appel (visiteur) : rejoindre, en très grand, puis le pied de page
function AppelFinal() {
  return (
    <section aria-labelledby="ac-appel" className="dia ep-appel revele" data-ton="feuille" data-dia="À toi">
      <Etiquettes nom="À toi" />
      <div className="dia-contenu dia-appel-contenu">
        <h2 id="ac-appel" className="dia-titre dia-titre-geant">
          <Mots texte="Ton campus t’attend." />
        </h2>
        <p className="ep-intro">Crée ton compte avec ton adresse de l’école : c’est gratuit, et tes coordonnées restent à toi.</p>
        {/* Le bouton est dans un conteneur : c'est lui qui apparaît, le bouton garde ses propres transitions au survol */}
        <div className="ep-actions">
          <Link href="/inscription" className="btn btn-citron">
            Créer mon compte
            {FLECHE}
          </Link>
        </div>
      </div>
      <PiedAccueil />
    </section>
  );
}

// Pied de page de l'accueil : sous le dernier appel (visiteur), sous les questions (compte)
function PiedAccueil() {
  return (
    <footer className="pied-accueil dia-contenu">
      <p className="pied-accueil-signature">Trokéo — l’entraide des étudiants de l’ESP</p>
      <nav aria-label="Liens du pied de page" className="pied-accueil-liens">
        <Link href="/annonces" className="lien-jaune">
          Annonces
        </Link>
        <Link href="/annonces/publier" className="lien-jaune">
          Publier
        </Link>
        <Link href="/accueil#comment-ca-marche" className="lien-jaune">
          Comment ça marche
        </Link>
        <Link href="/mentions-legales" className="lien-jaune">
          Mentions légales
        </Link>
        <Link href="/confidentialite" className="lien-jaune">
          Confidentialité
        </Link>
      </nav>
    </footer>
  );
}
