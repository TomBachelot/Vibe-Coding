import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import CadreAppli from "../../components/CadreAppli";
import CarteUnivers from "../../components/CarteUnivers";
import IconeCategorie from "../../components/IconeCategorie";
import Compteur from "../../components/accueil/Compteur";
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
import { lireAnnonces, type CarteAnnonce } from "../annonces/lire-liste";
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

// La grande phrase qui s'allume mot à mot au défilement
const PHRASE = "Ici, ton talent vaut de l’or. Un shooting contre un montage, un site contre des cours d’anglais : tu donnes, tu reçois, entre étudiants de l’ESP.".split(" ");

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

// Accueil complet (refait le 12/11, à ta demande : « grand, lisible, spacieux, animé », façon nova et Apple) : la page
// d'accueil du site, à côté de la landing validée (« / »). Un compte connecté qui ouvre « / » arrive ici
// (src/proxy.ts). Tout en pleine largeur : une vidéo libre de droits (Mixkit) qui se rétrécit en carte au
// défilement, ta photo de l'ESP Paris en image d'attente et sous une grande phrase qui s'allume mot à mot, des
// cartes de verre. Rien ne bouge si l'appareil demande moins de mouvement ; les vidéos ont un bouton pause.
export default function Page() {
  return (
    <CadreAppli>
      <Mouvements />
      <div className="accueil-complet">
        <section aria-labelledby="ac-titre" className="heros-accueil pleine-largeur" data-parallaxe data-defilement="sortie">
          <div className="heros-media">
            <VideoFond src="/videos/etudiants-entraide.mp4" poster={photo.src} className="heros-video" etiquette="des étudiants s’entraident autour d’une table" />
            <div aria-hidden="true" className="heros-voile" />
          </div>
          <div className="heros-contenu">
            <Suspense fallback={<p className="heros-surtitre">L’entraide des étudiants de l’ESP</p>}>
              <Surtitre />
            </Suspense>
            <h1 id="ac-titre" className="heros-titre">
              Troque tes <em>talents</em> avec ton campus.
            </h1>
            <p className="heros-texte">
              Un shooting contre un montage, un site contre des cours d’anglais, une place en coloc ou en covoit’ : propose ce que tu sais faire, trouve ce dont tu as besoin.
            </p>
            <Suspense fallback={<div className="heros-actions" />}>
              <ActionsHeros />
            </Suspense>
            <p className="heros-promesse">
              <span aria-hidden="true">🔒</span> Tes coordonnées restent cachées jusqu’à ton accord.
            </p>
          </div>
          <Suspense fallback={null}>
            <CartesVerre />
          </Suspense>
        </section>

        <Suspense fallback={null}>
          <Raccourcis />
        </Suspense>

        <BandeauUnivers />

        <section aria-labelledby="ac-annonces" className="accueil-section revele">
          <Suspense
            fallback={
              <>
                <h2 id="ac-annonces" className="accueil-titre">
                  Les dernières annonces
                </h2>
                <p role="status" className="text-sur-feuille-doux">
                  Chargement des annonces…
                </p>
              </>
            }
          >
            <DernieresAnnonces />
          </Suspense>
        </section>

        <section aria-labelledby="ac-phrase" className="phrase-accueil pleine-largeur" data-defilement="traversee">
          <div className="phrase-epingle">
            <Image src={photo} alt="Des étudiantes et étudiants de l’ESP travaillent ensemble autour d’un canapé jaune, au campus de Paris." fill sizes="100vw" placeholder="blur" className="phrase-photo" />
            <div aria-hidden="true" className="phrase-voile" />
            <h2 id="ac-phrase" className="phrase-texte" style={{ "--n": PHRASE.length } as React.CSSProperties}>
              {/* Lue d'un bloc par les lecteurs d'écran ; les mots qui s'allument sont décoratifs */}
              <span className="sr-only">{PHRASE.join(" ")}</span>
              <span aria-hidden="true">
                {PHRASE.map((mot, i) => (
                  <span key={i} className="phrase-mot" style={{ "--i": i } as React.CSSProperties}>
                    {mot}{" "}
                  </span>
                ))}
              </span>
            </h2>
            <p className="phrase-credit">Photo : e.linel · ESP Paris</p>
          </div>
        </section>

        <Suspense fallback={null}>
          <Chiffres />
        </Suspense>

        <section aria-labelledby="ac-etapes" className="accueil-section revele">
          <div className="accueil-entete">
            <h2 id="ac-etapes" className="accueil-titre">
              Comment ça marche
            </h2>
            <p className="accueil-intro">Trois étapes, et tu échanges avec quelqu’un de ton campus.</p>
          </div>
          <ol className="etapes-accueil">
            {ETAPES.map((etape) => (
              <li key={etape.numero} className="etape-accueil" data-incline>
                <span aria-hidden="true" className="etape-accueil-numero">
                  {etape.numero}
                </span>
                <h3 className="etape-accueil-titre">{etape.titre}</h3>
                <p className="etape-accueil-texte">{etape.texte}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="ac-univers" className="accueil-section revele">
          <div className="accueil-entete">
            <h2 id="ac-univers" className="accueil-titre">
              Sept univers
            </h2>
            <p className="accueil-intro">Photo, vidéo, code, réseaux, logement, trajets… Ce que les étudiants s’échangent le plus.</p>
          </div>
          <ul className="grille-univers-accueil">
            {CATEGORIES.map((c, i) => (
              <li key={c.id} style={{ animationDelay: `${i * 40}ms` }} data-incline>
                <Link href={`/annonces?categorie=${c.id}`} className="tuile-univers fond-univers" data-univers={c.id}>
                  <IconeCategorie categorie={c.id} taille={40} className="tuile-icone" />
                  <span className="tuile-nom">{c.libelle.replace("/", "/​")}</span>
                  <span className="tuile-texte">{DESCRIPTIONS_UNIVERS[c.id]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="ac-ia" className="accueil-section accueil-ia revele">
          <div className="accueil-ia-texte">
            <h2 id="ac-ia" className="accueil-titre">
              L’IA t’aide, tu décides <span className="pastille-ia">✨ IA</span>
            </h2>
            <p className="accueil-intro">L’IA propose, tu relis : rien n’est enregistré ni envoyé sans ton clic, et elle ne reçoit jamais tes coordonnées.</p>
            <ul className="liste-ia">
              {IA.map((carte) => (
                <li key={carte.titre} className="ligne-ia">
                  <span aria-hidden="true" className="ligne-ia-emoji">
                    {carte.emoji}
                  </span>
                  <div className="flex min-w-0 flex-col gap-1">
                    <h3 className="carte-accueil-titre">{carte.titre}</h3>
                    <p className="carte-accueil-texte">{carte.texte}</p>
                    {carte.href ? (
                      <Link href={carte.href} className="lien-feuille self-start">
                        {carte.lien}
                      </Link>
                    ) : (
                      <span className="pastille-bientot mt-1">Bientôt</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
          {/* Démonstration décorative : un CV d'où sortent des compétences (les vraies se valident à la main) */}
          <div aria-hidden="true" className="demo-cv">
            <div className="demo-cv-feuille">
              <span className="demo-cv-nom" />
              <span className="demo-cv-ligne" />
              <span className="demo-cv-ligne demo-cv-courte" />
              <span className="demo-cv-ligne" />
              <span className="demo-cv-ligne demo-cv-courte" />
              <span className="demo-cv-ligne" />
            </div>
            <ul className="demo-cv-puces">
              {["Photo de soirée", "Montage vidéo", "Anglais courant", "Lightroom"].map((p, i) => (
                <li key={p} style={{ animationDelay: `${i * 0.5}s` }}>
                  ✨ {p}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="ac-regles" className="accueil-section revele">
          <div className="accueil-entete">
            <h2 id="ac-regles" className="accueil-titre">
              Tes protections
            </h2>
            <p className="accueil-intro">Trois règles d’or, garanties par la base de données elle-même, pas seulement à l’écran.</p>
          </div>
          <ul className="cartes-accueil">
            {REGLES.map((regle) => (
              <li key={regle.titre} className="carte-accueil-info carte-regle" data-incline>
                <span aria-hidden="true" className="carte-accueil-emoji">
                  {regle.emoji}
                </span>
                <h3 className="carte-accueil-titre">{regle.titre}</h3>
                <p className="carte-accueil-texte">{regle.texte}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Les 6 campus : un visiteur les a déjà plus haut (pour choisir) ; un compte les voit ici */}
        <Suspense fallback={null}>
          <CampusPourCompte />
        </Suspense>

        <section aria-labelledby="ac-faq" className="accueil-section accueil-faq revele">
          <div className="accueil-faq-titre">
            <h2 id="ac-faq" className="accueil-titre">
              Questions fréquentes
            </h2>
            <p className="accueil-intro">Tout ce qu’on nous demande, en deux lignes.</p>
          </div>
          <div className="faq">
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
            <Link href="/comment-ca-marche" className="lien-jaune">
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

// Le haut du bandeau : bonjour et campus pour un compte, la signature pour un visiteur
async function Surtitre() {
  const session = await lireSession();
  if (!session) return <p className="heros-surtitre">L’entraide des étudiants de l’ESP</p>;
  const campus = await lireMonCampus();
  return (
    <p className="heros-surtitre">
      Salut {session.prenom} <span aria-hidden="true">👋</span>
      {campus.statut === "ok" ? ` · Campus de ${libelleCampus(campus.campus)}` : ""}
    </p>
  );
}

async function ActionsHeros() {
  const session = await lireSession();
  return (
    <div className="heros-actions">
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
      <Link href="/annonces" className="btn btn-contour">
        Voir les annonces
      </Link>
      {session ? null : (
        <Link href="/connexion?suite=%2Faccueil" className="btn btn-contour heros-connexion">
          Se connecter
        </Link>
      )}
    </div>
  );
}

// Cartes de verre qui flottent sur la photo : de vraies annonces du campus (ou des 6 campus pour un visiteur)
async function CartesVerre() {
  const session = await lireSession();
  const lecture = await lireAnnonces({ type: null, categorie: null });
  const annonces = lecture.statut === "ok" ? lecture.annonces.slice(0, 2) : [];
  const [chiffre] = await lireChiffres(Boolean(session));
  return (
    <div className="heros-cartes">
      {annonces.map((a, i) => (
        <div key={a.id} className={`couche couche-${i + 1}`}>
          <CarteVerre annonce={a} />
        </div>
      ))}
      {chiffre ? (
        <div className="couche couche-3" aria-hidden="true">
          <p className="carte-verre carte-verre-chiffre flotte">
            <span className="carte-verre-grand">{chiffre.valeur.toLocaleString("fr-FR")}</span>
            <span>{chiffre.libelle}</span>
          </p>
        </div>
      ) : null}
    </div>
  );
}

function CarteVerre({ annonce }: { annonce: CarteAnnonce }) {
  const categorie = (CATEGORIES.find((c) => c.id === annonce.categorie)?.id ?? "autre") as Categorie;
  const type = TYPES_ANNONCE.find((t) => t.id === annonce.type)?.libelle ?? "";
  return (
    <Link href={`/annonces/${annonce.id}`} className="carte-verre flotte">
      <span className="carte-verre-icone" data-univers={categorie} aria-hidden="true">
        <IconeCategorie categorie={categorie} taille={22} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="carte-verre-type">{type}</span>
        <span className="carte-verre-titre">{annonce.titre}</span>
        <span className="carte-verre-qui">
          {annonce.profils?.prenom ?? "Un élève"} · {ilYa(new Date(annonce.cree_le))}
        </span>
      </span>
    </Link>
  );
}

// Juste sous le bandeau, pour un compte : ses raccourcis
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
  return (
    <ul className="raccourcis revele" aria-label="Raccourcis">
      <li data-incline>
        <Link href="/annonces/publier" className="raccourci raccourci-principal">
          <span aria-hidden="true" className="raccourci-emoji">
            ➕
          </span>
          <span className="raccourci-titre">Publier une annonce</span>
          <span className="raccourci-texte">Ce que tu proposes ou ce que tu cherches</span>
        </Link>
      </li>
      <li data-incline>
        <Link href="/demandes" className="raccourci">
          <span aria-hidden="true" className="raccourci-emoji">
            💬
          </span>
          <span className="raccourci-titre">Mes demandes</span>
          <span className="raccourci-texte">Reçues et envoyées, coordonnées après accord</span>
        </Link>
      </li>
      <li data-incline>
        <Link href="/profil/competences" className="raccourci" data-a-faire={competences === 0 || undefined}>
          <span aria-hidden="true" className="raccourci-emoji">
            ✨
          </span>
          <span className="raccourci-titre">{competences ? "Mes compétences" : "Ajoute tes compétences"}</span>
          <span className="raccourci-texte">{competences ? `${competences} sur ton profil public` : "Depuis ton CV ou à la main : les autres te trouveront"}</span>
        </Link>
      </li>
    </ul>
  );
}

// Les 7 univers qui défilent en grand, dans les deux sens (décoratif : les liens sont plus bas)
function BandeauUnivers() {
  const piste = (inverse: boolean) => (
    <div className={`defile-piste${inverse ? " defile-inverse" : ""}`}>
      {[...CATEGORIES, ...CATEGORIES].map((c, i) => (
        <span key={`${c.id}-${i}`} className={`defile-mot${i >= CATEGORIES.length ? " defile-double" : ""}`}>
          <span className="defile-pastille fond-univers" data-univers={c.id}>
            <IconeCategorie categorie={c.id} taille={26} />
          </span>
          {c.libelle}
        </span>
      ))}
    </div>
  );
  return (
    <div aria-hidden="true" className="defile pleine-largeur">
      {piste(false)}
      {piste(true)}
    </div>
  );
}

// Les 6 dernières annonces du campus du compte ; un visiteur choisit d'abord son campus
async function DernieresAnnonces() {
  const session = await lireSession();
  if (!session) {
    return (
      <>
        <div className="accueil-entete">
          <h2 id="ac-annonces" className="accueil-titre">
            Les annonces de ton campus
          </h2>
          <p className="accueil-intro">Choisis un campus pour voir ce que ses étudiants proposent et cherchent en ce moment.</p>
        </div>
        <ul className="choix-campus" aria-label="Choisir un campus">
          {CAMPUS.map((c, i) => (
            <li key={c.id} data-incline>
              <Link href={`/annonces?campus=${c.id}`} className="tuile-campus" data-rang={i} style={{ animationDelay: `${i * 50}ms` }}>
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
      <div className="accueil-entete">
        <h2 id="ac-annonces" className="accueil-titre">
          {nom ? `Les dernières annonces à ${nom}` : "Les dernières annonces"}
        </h2>
        <Link href="/annonces" className="lien-feuille">
          Voir toutes les annonces
        </Link>
      </div>
      {lecture.statut === "erreur" ? (
        <div role="alert" className="message-erreur">
          <span>
            Impossible de charger les annonces : vérifie ta connexion, puis{" "}
            <Link href="/accueil" className="lien-feuille">
              recharge la page
            </Link>
            .
          </span>
        </div>
      ) : lecture.annonces.length === 0 ? (
        <div className="etat-vide">
          <p className="text-sur-feuille-doux">Aucune annonce sur ton campus pour l’instant : lance-toi, la première sera la tienne.</p>
          <Link href="/annonces/publier" className="btn btn-contour-feuille self-start">
            Publier la première annonce
          </Link>
        </div>
      ) : (
        <ul className="grille-annonces accueil-annonces-liste" aria-label="Dernières annonces">
          {lecture.annonces.slice(0, 6).map((a, i) => (
            <li key={a.id} className="apparition" style={{ animationDelay: `${i * 45}ms` }} data-incline>
              <CarteUnivers
                type={a.type}
                categorie={a.categorie}
                titre={a.titre}
                description={a.description}
                prenom={a.profils?.prenom ?? "Un élève"}
                quand={ilYa(new Date(a.cree_le))}
                href={`/annonces/${a.id}`}
                className="carte-liste"
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

// Trois grands chiffres qui comptent ; les chiffres vivants seulement à partir de 20 (src/lib/chiffres.ts)
async function Chiffres() {
  const session = await lireSession();
  const chiffres = await lireChiffres(Boolean(session));
  return (
    <section aria-label="Trokéo en chiffres" className="chiffres-accueil revele">
      <ul className="chiffres-liste">
        {chiffres.map((c) => (
          <li key={c.libelle} className="chiffre">
            <Compteur valeur={c.valeur} />
            <span className="chiffre-libelle">{c.libelle}</span>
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
    <section aria-labelledby="ac-campus" className="accueil-section revele">
      <div className="accueil-entete">
        <h2 id="ac-campus" className="accueil-titre">
          6 campus ESP
        </h2>
        <p className="accueil-intro">Chaque campus a ses annonces : tu échanges avec les étudiants que tu croises. Tu peux changer de campus dans ton profil.</p>
      </div>
      <ul className="choix-campus" aria-label="Campus de l’ESP">
        {CAMPUS.map((c, i) => (
          <li key={c.id} className="tuile-campus tuile-campus-info" data-rang={i}>
            <span className="tuile-campus-nom">{c.libelle}</span>
            <span className="tuile-campus-texte">Campus ESP</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Le dernier appel, en grand : publier (compte) ou rejoindre (visiteur)
async function AppelFinal() {
  const session = await lireSession();
  return (
    <section aria-labelledby="ac-appel" className="appel-accueil pleine-largeur revele">
      <div className="appel-media">
        <VideoFond src="/videos/idees-post-it.mp4" poster="/videos/idees-post-it.webp" className="appel-video" etiquette="une équipe colle des idées sur une vitre" />
        <div aria-hidden="true" className="appel-voile" />
      </div>
      <div className="appel-contenu">
        <h2 id="ac-appel" className="appel-accueil-titre">
          {session ? "Ton talent manque au campus." : "Ton campus t’attend."}
        </h2>
        <p className="appel-accueil-texte">{session ? "Une annonce prend deux minutes, et l’IA peut la rédiger pour toi." : "Crée ton compte avec ton adresse de l’école : c’est gratuit, et tes coordonnées restent à toi."}</p>
        <Link href={session ? "/annonces/publier" : "/inscription"} className="btn btn-citron self-start">
          {session ? "Publier une annonce" : "Créer mon compte"}
          {FLECHE}
        </Link>
      </div>
    </section>
  );
}
