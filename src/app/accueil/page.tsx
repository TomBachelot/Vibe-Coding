import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import CadreAppli from "../../components/CadreAppli";
import IconeCategorie from "../../components/IconeCategorie";
import MonumentCampus from "../../components/MonumentCampus";
import CarteEtape from "../../components/accueil/CarteEtape";
import Mouvements from "../../components/accueil/Mouvements";
import VideoFond from "../../components/accueil/VideoFond";
import { ETAPES } from "../../components/etapes";
import { CATEGORIES, DESCRIPTIONS_UNIVERS, TYPES_ANNONCE, type Categorie } from "../../lib/annonces";
import { CAMPUS, libelleCampus } from "../../lib/campus";
import { lireChiffres } from "../../lib/chiffres";
import { lireMonCampus } from "../../lib/mon-campus";
import { lireSession } from "../../lib/session";
import { creerClientServeur } from "../../lib/supabase/serveur";
import { ilYa } from "../../lib/temps";
import { lireAnnonces } from "../annonces/lire-liste";
import photo from "./photo-etudiants-esp-paris.webp";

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

const IA = [
  {
    emoji: "📄",
    titre: "Ton profil depuis ton CV",
    texte: "Dépose ton CV : l’IA en tire tes compétences, tu les relis et tu valides. Ton CV n’est jamais enregistré.",
    href: "/profil/competences",
    lien: "Ajouter mes compétences",
  },
  {
    emoji: "✍️",
    titre: "Ton annonce rédigée pour toi",
    texte: "Deux ou trois phrases en vrac : l’IA propose le titre, la description et l’univers. Tu corriges, tu publies.",
    href: "/annonces/publier",
    lien: "Publier une annonce",
  },
  {
    emoji: "🧭",
    titre: "Les bonnes personnes",
    texte: "Sur une annonce « Je cherche », l’IA te suggérera les étudiants qui ont le talent qu’il te faut.",
    href: null,
    lien: null,
  },
];

const REGLES = [
  {
    emoji: "🔒",
    titre: "Tes coordonnées après ton accord",
    texte: "Ton email et ton téléphone ne sont montrés qu’à la personne dont tu acceptes la demande. Jamais avant.",
  },
  {
    emoji: "✋",
    titre: "Tes contenus sont à toi",
    texte: "Toi seul peux modifier ou supprimer tes annonces, tes compétences et ton compte.",
  },
  {
    emoji: "💬",
    titre: "Tes échanges restent privés",
    texte: "Le message d’une demande n’est lisible que par vous deux.",
  },
];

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

// Accueil complet, version « Épure » (12/11, ton choix) : la page d'accueil du site, à côté de la landing validée
// (« / ») ; un compte connecté qui ouvre « / » arrive ici (src/proxy.ts). Tout le contenu est gardé, mais une seule
// idée par écran, centrée, avec beaucoup de vide : des titres moyens, presque pas de boîtes (seules les annonces
// sont des cartes), une seule vidéo calme dans un grand cadre arrondi. Chaque bloc apparaît en fondu doux quand il
// arrive à l'écran ; rien ne bouge si l'appareil demande moins de mouvement, et la vidéo a son bouton pause.
export default function Page() {
  return (
    <CadreAppli>
      <Mouvements />
      <div className="epure">
        <section aria-labelledby="ac-titre" className="ep-heros">
          <div className="ep-heros-texte">
            <Suspense fallback={<p className="ep-surtitre">L’entraide des étudiants de l’ESP</p>}>
              <Surtitre />
            </Suspense>
            <h1 id="ac-titre" className="ep-titre-page">
              Troque tes <em>talents</em> avec ton campus.
            </h1>
            <p className="ep-chapo">Un shooting contre un montage, un site contre des cours d’anglais, une place en coloc ou en covoit’ : propose ce que tu sais faire, trouve ce dont tu as besoin.</p>
            <Suspense fallback={<div className="ep-actions" />}>
              <ActionsHeros />
            </Suspense>
            <p className="ep-promesse">
              <span aria-hidden="true">🔒</span> Tes coordonnées restent cachées jusqu’à ton accord.
            </p>
          </div>
          <div className="ep-cadre ep-cadre-video revele">
            <VideoFond src="/videos/etudiants-entraide.mp4" poster={photo.src} className="ep-video" etiquette="des étudiants s’entraident autour d’une table" vitesse={0.8} />
          </div>
        </section>

        <Suspense fallback={null}>
          <Raccourcis />
        </Suspense>

        <section aria-labelledby="ac-annonces" className="ep-section revele">
          <Suspense
            fallback={
              <div className="ep-entete">
                <h2 id="ac-annonces" className="ep-titre">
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
        </section>

        <section aria-labelledby="ac-phrase" className="ep-section ep-phrase revele">
          <h2 id="ac-phrase" className="ep-phrase-texte">
            Ici, ton talent vaut de l’or. Un shooting contre un montage, un site contre des cours d’anglais : tu donnes, tu reçois, entre étudiants de l’ESP.
          </h2>
          <figure className="ep-cadre ep-cadre-photo">
            <Image src={photo} alt="Des étudiantes et étudiants de l’ESP travaillent ensemble autour d’un canapé jaune, au campus de Paris." sizes="(min-width: 80rem) 1200px, 100vw" placeholder="blur" className="ep-photo" />
            <figcaption className="ep-credit">Photo : e.linel · ESP Paris</figcaption>
          </figure>
        </section>

        <Suspense fallback={null}>
          <Chiffres />
        </Suspense>

        <section id="comment-ca-marche" aria-labelledby="ac-etapes" className="ep-section revele">
          <div className="ep-entete">
            <h2 id="ac-etapes" className="ep-titre">
              Comment ça marche
            </h2>
            <p className="ep-intro">Trois étapes, et tu échanges avec quelqu’un de ton campus.</p>
          </div>
          <ol className="ep-colonnes ep-etapes">
            {ETAPES.map((etape, i) => (
              <CarteEtape key={etape.numero} {...etape} rang={i} />
            ))}
          </ol>
        </section>

        <section aria-labelledby="ac-univers" className="ep-section revele">
          <div className="ep-entete">
            <h2 id="ac-univers" className="ep-titre">
              Sept univers
            </h2>
            <p className="ep-intro">Photo, vidéo, code, réseaux, logement, trajets… Ce que les étudiants s’échangent le plus.</p>
          </div>
          <ul className="ep-univers">
            {CATEGORIES.map((c, i) => (
              <li key={c.id} style={{ "--rang": i } as React.CSSProperties}>
                <Link href={`/annonces?categorie=${c.id}`} className="ep-univers-lien" data-univers={c.id}>
                  <span aria-hidden="true" className="ep-univers-icone">
                    <IconeCategorie categorie={c.id} taille={24} />
                  </span>
                  <span className="ep-univers-nom">{c.libelle}</span>
                  <span className="ep-univers-texte">{DESCRIPTIONS_UNIVERS[c.id]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="ac-ia" className="ep-section revele">
          <div className="ep-entete">
            <h2 id="ac-ia" className="ep-titre">
              L’IA t’aide, tu décides <span className="pastille-ia">✨ IA</span>
            </h2>
            <p className="ep-intro">L’IA propose, tu relis : rien n’est enregistré ni envoyé sans ton clic, et elle ne reçoit jamais tes coordonnées.</p>
          </div>
          <ul className="ep-colonnes">
            {IA.map((carte, i) => (
              <li key={carte.titre} className="ep-colonne" style={{ "--rang": i } as React.CSSProperties}>
                <span aria-hidden="true" className="ep-emoji">
                  {carte.emoji}
                </span>
                <h3 className="ep-sous-titre">{carte.titre}</h3>
                <p className="ep-texte">{carte.texte}</p>
                {carte.href ? (
                  <Link href={carte.href} className="lien-feuille">
                    {carte.lien}
                  </Link>
                ) : (
                  <span className="pastille-bientot">Bientôt</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="ac-regles" className="ep-section revele">
          <div className="ep-entete">
            <h2 id="ac-regles" className="ep-titre">
              Tes protections
            </h2>
            <p className="ep-intro">Trois règles d’or, garanties par la base de données elle-même, pas seulement à l’écran.</p>
          </div>
          <ul className="ep-colonnes">
            {REGLES.map((regle, i) => (
              <li key={regle.titre} className="ep-colonne" style={{ "--rang": i } as React.CSSProperties}>
                <span aria-hidden="true" className="ep-emoji">
                  {regle.emoji}
                </span>
                <h3 className="ep-sous-titre">{regle.titre}</h3>
                <p className="ep-texte">{regle.texte}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Les 6 campus : un visiteur les a déjà plus haut (pour choisir) ; un compte les voit ici */}
        <Suspense fallback={null}>
          <CampusPourCompte />
        </Suspense>

        <section aria-labelledby="ac-faq" className="ep-section revele">
          <div className="ep-entete">
            <h2 id="ac-faq" className="ep-titre">
              Questions fréquentes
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
        </section>

        <Suspense fallback={null}>
          <AppelFinal />
        </Suspense>

        <footer className="pied-accueil">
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
      </div>
    </CadreAppli>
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

async function ActionsHeros() {
  const session = await lireSession();
  return (
    <div className="ep-actions">
      {session ? (
        <Link href="/annonces/publier" className="btn btn-citron">
          Publier une annonce
          {FLECHE}
        </Link>
      ) : (
        <Link href="/inscription" className="btn btn-citron">
          Créer mon compte
          {FLECHE}
        </Link>
      )}
      <Link href="/annonces" className="btn btn-contour-feuille">
        Voir les annonces
      </Link>
      {session ? null : (
        <Link href="/connexion?suite=%2Faccueil" className="btn btn-contour-feuille">
          Se connecter
        </Link>
      )}
    </div>
  );
}

// Juste sous la vidéo, pour un compte : trois raccourcis, en simple texte
async function Raccourcis() {
  const session = await lireSession();
  if (!session) return null;
  let competences: number | null = null;
  try {
    const supabase = await creerClientServeur();
    const { data } = await supabase.from("profils").select("competences").eq("id", session.id).maybeSingle();
    competences = ((data as { competences?: string[] } | null)?.competences ?? []).length;
  } catch {
    competences = null;
  }
  const liens = [
    { href: "/annonces/publier", emoji: "➕", titre: "Publier une annonce", texte: "Ce que tu proposes ou ce que tu cherches" },
    { href: "/demandes", emoji: "💬", titre: "Mes demandes", texte: "Reçues et envoyées, coordonnées après accord" },
    {
      href: "/profil/competences",
      emoji: "✨",
      titre: competences ? "Mes compétences" : "Ajoute tes compétences",
      texte: competences ? `${competences} sur ton profil public` : "Depuis ton CV ou à la main : les autres te trouveront",
    },
  ];
  return (
    <ul className="ep-raccourcis revele" aria-label="Raccourcis">
      {liens.map((l, i) => (
        <li key={l.href} style={{ "--rang": i } as React.CSSProperties}>
          <Link href={l.href} className="ep-raccourci">
            <span aria-hidden="true" className="ep-raccourci-emoji">
              {l.emoji}
            </span>
            <span className="ep-raccourci-titre">{l.titre}</span>
            <span className="ep-raccourci-texte">{l.texte}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

// Les 6 dernières annonces du campus du compte ; un visiteur choisit d'abord son campus
async function DernieresAnnonces() {
  const session = await lireSession();
  if (!session) {
    return (
      <>
        <div className="ep-entete">
          <h2 id="ac-annonces" className="ep-titre">
            Les annonces de ton campus
          </h2>
          <p className="ep-intro">Choisis un campus pour voir ce que ses étudiants proposent et cherchent en ce moment.</p>
        </div>
        <ul className="choix-campus ep-campus" aria-label="Choisir un campus">
          {CAMPUS.map((c, i) => (
            <li key={c.id} style={{ "--rang": i } as React.CSSProperties}>
              <Link href={`/annonces?campus=${c.id}`} className="tuile-campus" data-rang={i}>
                <MonumentCampus campus={c.id} />
                <span className="tuile-campus-nom">{c.libelle}</span>
                <span className="tuile-campus-texte">Voir les annonces</span>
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
        <h2 id="ac-annonces" className="ep-titre">
          {nom ? `Les dernières annonces à ${nom}` : "Les dernières annonces"}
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
            const univers = CATEGORIES.find((c) => c.id === categorie)?.libelle ?? "Autre";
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

// Trois chiffres, posés simplement ; les chiffres vivants seulement à partir de 20 (src/lib/chiffres.ts)
async function Chiffres() {
  const session = await lireSession();
  const chiffres = await lireChiffres(Boolean(session));
  return (
    <section aria-label="Trokéo en chiffres" className="ep-section ep-chiffres revele">
      <ul className="ep-colonnes">
        {chiffres.map((c, i) => (
          <li key={c.libelle} className="ep-chiffre" style={{ "--rang": i } as React.CSSProperties}>
            <span className="ep-chiffre-valeur">{c.valeur.toLocaleString("fr-FR")}</span>
            <span className="ep-chiffre-libelle">{c.libelle}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function CampusPourCompte() {
  const session = await lireSession();
  if (!session) return null;
  return (
    <section aria-labelledby="ac-campus" className="ep-section revele">
      <div className="ep-entete">
        <h2 id="ac-campus" className="ep-titre">
          6 campus ESP
        </h2>
        <p className="ep-intro">Chaque campus a ses annonces : tu échanges avec les étudiants que tu croises. Tu peux changer de campus dans ton profil.</p>
      </div>
      <ul className="choix-campus ep-campus" aria-label="Campus de l’ESP">
        {CAMPUS.map((c, i) => (
          <li key={c.id} className="tuile-campus tuile-campus-info" data-rang={i} style={{ "--rang": i } as React.CSSProperties}>
            <MonumentCampus campus={c.id} />
            <span className="tuile-campus-nom">{c.libelle}</span>
            <span className="tuile-campus-texte">Campus ESP</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Le dernier appel : publier (compte) ou rejoindre (visiteur), centré, sans rien autour
async function AppelFinal() {
  const session = await lireSession();
  return (
    <section aria-labelledby="ac-appel" className="ep-section ep-appel revele">
      <h2 id="ac-appel" className="ep-titre ep-titre-appel">
        {session ? "Ton talent manque au campus." : "Ton campus t’attend."}
      </h2>
      <p className="ep-intro">{session ? "Une annonce prend deux minutes, et l’IA peut la rédiger pour toi." : "Crée ton compte avec ton adresse de l’école : c’est gratuit, et tes coordonnées restent à toi."}</p>
      <Link href={session ? "/annonces/publier" : "/inscription"} className="btn btn-citron">
        {session ? "Publier une annonce" : "Créer mon compte"}
        {FLECHE}
      </Link>
    </section>
  );
}
