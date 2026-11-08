import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import CadreAppli from "../../components/CadreAppli";
import CarteUnivers from "../../components/CarteUnivers";
import IconeCategorie from "../../components/IconeCategorie";
import { ETAPES } from "../../components/etapes";
import { CATEGORIES, DESCRIPTIONS_UNIVERS } from "../../lib/annonces";
import { CAMPUS, libelleCampus } from "../../lib/campus";
import { lireMonCampus } from "../../lib/mon-campus";
import { lireSession } from "../../lib/session";
import { creerClientServeur } from "../../lib/supabase/serveur";
import { ilYa } from "../../lib/temps";
import { lireAnnonces } from "../annonces/lire-liste";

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
  { emoji: "📄", titre: "Ton profil depuis ton CV", texte: "Dépose ton CV : l’IA en tire tes compétences, tu les relis et tu valides. Ton CV n’est jamais enregistré.", href: "/profil/competences", lien: "Ajouter mes compétences" },
  { emoji: "✍️", titre: "Ton annonce rédigée pour toi", texte: "Écris deux ou trois phrases en vrac : l’IA propose le titre, la description et l’univers. Tu corriges, tu publies.", href: "/annonces/publier", lien: "Publier une annonce" },
  { emoji: "🧭", titre: "Les bonnes personnes", texte: "Sur une annonce « Je cherche », l’IA te suggérera les étudiants qui ont le talent qu’il te faut. Bientôt.", href: null, lien: null },
];

const REGLES = [
  { emoji: "🔒", titre: "Tes coordonnées après ton accord", texte: "Ton email et ton téléphone ne sont montrés qu’à la personne dont tu acceptes la demande. Jamais avant." },
  { emoji: "✋", titre: "Tes contenus sont à toi", texte: "Toi seul peux modifier ou supprimer tes annonces, tes compétences et ton compte." },
  { emoji: "💬", titre: "Tes échanges restent privés", texte: "Le message d’une demande n’est lisible que par vous deux." },
];

const FAQ = [
  { q: "Qui peut s’inscrire ?", r: "Les étudiants de l’ESP, avec leur adresse de l’école : @mail-esp.com ou @mail-esd.com. Le compte s’active d’un clic sur le lien reçu par email." },
  { q: "C’est gratuit ?", r: "Oui, entièrement, et sans publicité. Trokéo ne gère aucun paiement : vous vous mettez d’accord entre vous (un talent contre un autre, un coup de main…)." },
  { q: "Quand mes coordonnées sont-elles visibles ?", r: "Seulement quand tu acceptes une demande de contact, ou quand la tienne est acceptée : l’autre personne voit alors ton email, et ton téléphone si tu l’as indiqué." },
  { q: "Pourquoi je ne vois que mon campus ?", r: "Trokéo relie les étudiants d’un même campus, pour échanger en vrai. Tu choisis ton campus en créant ton compte, et tu peux en changer dans ton profil." },
  { q: "Que fait l’IA de mon CV ?", r: "Elle en tire des compétences, que tu relis avant de valider. Ton CV est lu puis oublié : il n’est jamais enregistré. Rien n’est publié sans ton clic." },
  { q: "Comment supprimer mon compte ?", r: "Dans Mon profil, « Supprimer mon compte » efface aussitôt ton profil, tes coordonnées, tes annonces et tes demandes." },
];

// Accueil complet (08/11, à ta demande) : la « page d'accueil du site », en plus de la landing validée (« / »).
// Un compte connecté qui ouvre « / » arrive ici (src/proxy.ts). Tout y est : tes raccourcis, les dernières annonces
// de ton campus, comment ça marche, les univers, les IA, tes protections, les campus et les questions fréquentes.
export default function Page() {
  return (
    <CadreAppli titre="L’entraide de ton campus" sousTitre="Propose ce que tu sais faire, trouve ce dont tu as besoin, entre étudiants de l’ESP.">
      <div className="accueil-complet">
        <Suspense fallback={<p role="status" className="text-sur-feuille-doux">Chargement…</p>}>
          <Bonjour />
        </Suspense>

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

        <section aria-labelledby="ac-etapes" className="accueil-section revele">
          <h2 id="ac-etapes" className="accueil-titre">
            Comment ça marche
          </h2>
          <ol className="etapes-page">
            {ETAPES.map((etape) => (
              <li key={etape.numero} className="etape-page">
                <span aria-hidden="true" className="etape-page-numero">
                  {etape.numero}
                </span>
                <h3 className="etape-page-titre">{etape.titre}</h3>
                <p className="etape-page-texte">{etape.texte}</p>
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
              <li key={c.id} style={{ animationDelay: `${i * 40}ms` }}>
                <Link href={`/annonces?categorie=${c.id}`} className="tuile-univers fond-univers" data-univers={c.id}>
                  <IconeCategorie categorie={c.id} taille={40} className="tuile-icone" />
                  <span className="tuile-nom">{c.libelle.replace("/", "/​")}</span>
                  <span className="tuile-texte">{DESCRIPTIONS_UNIVERS[c.id]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="ac-ia" className="accueil-section revele">
          <div className="accueil-entete">
            <h2 id="ac-ia" className="accueil-titre">
              L’IA t’aide, tu décides <span className="pastille-ia">✨ IA</span>
            </h2>
            <p className="accueil-intro">L’IA propose, tu relis : rien n’est enregistré ni envoyé sans ton clic, et elle ne reçoit jamais tes coordonnées.</p>
          </div>
          <ul className="cartes-accueil">
            {IA.map((carte) => (
              <li key={carte.titre} className="carte-accueil-info">
                <span aria-hidden="true" className="carte-accueil-emoji">
                  {carte.emoji}
                </span>
                <h3 className="carte-accueil-titre">{carte.titre}</h3>
                <p className="carte-accueil-texte">{carte.texte}</p>
                {carte.href ? (
                  <Link href={carte.href} className="lien-feuille mt-auto">
                    {carte.lien}
                  </Link>
                ) : (
                  <span className="pastille-bientot mt-auto">Bientôt</span>
                )}
              </li>
            ))}
          </ul>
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
              <li key={regle.titre} className="carte-accueil-info carte-regle">
                <span aria-hidden="true" className="carte-accueil-emoji">
                  {regle.emoji}
                </span>
                <h3 className="carte-accueil-titre">{regle.titre}</h3>
                <p className="carte-accueil-texte">{regle.texte}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Les 6 campus : un visiteur les a déjà en haut (pour choisir) ; un compte les voit ici */}
        <Suspense fallback={null}>
          <CampusPourCompte />
        </Suspense>

        <section aria-labelledby="ac-faq" className="accueil-section revele">
          <h2 id="ac-faq" className="accueil-titre">
            Questions fréquentes
          </h2>
          <div className="faq">
            {FAQ.map((item) => (
              <details key={item.q} className="faq-item">
                <summary className="faq-question">
                  <span>{item.q}</span>
                  <svg className="faq-plus" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </summary>
                <p className="faq-reponse">{item.r}</p>
              </details>
            ))}
          </div>
        </section>

        <footer className="pied-accueil">
          <p className="pied-accueil-signature">Trokéo — l’entraide des étudiants de l’ESP</p>
          <nav aria-label="Liens du pied de page" className="pied-accueil-liens">
            <Link href="/annonces" className="lien-feuille">
              Annonces
            </Link>
            <Link href="/annonces/publier" className="lien-feuille">
              Publier
            </Link>
            <Link href="/comment-ca-marche" className="lien-feuille">
              Comment ça marche
            </Link>
            <Link href="/mentions-legales" className="lien-feuille">
              Mentions légales
            </Link>
            <Link href="/confidentialite" className="lien-feuille">
              Confidentialité
            </Link>
          </nav>
        </footer>
      </div>
    </CadreAppli>
  );
}

// Le haut de l'accueil : bonjour et raccourcis pour un compte ; inscription et connexion pour un visiteur
async function Bonjour() {
  const session = await lireSession();
  if (!session) {
    return (
      <section aria-labelledby="ac-bonjour" className="accueil-bonjour apparition">
        <h2 id="ac-bonjour" className="accueil-titre-geant">
          Échange tes talents avec ton campus
        </h2>
        <p className="accueil-intro">Un shooting contre un montage, un site contre des cours d’anglais, une place en coloc ou en covoit’ : sur Trokéo, les étudiants de l’ESP s’entraident.</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link href="/inscription" className="btn btn-citron">
            Créer mon compte
            {FLECHE}
          </Link>
          <Link href="/connexion?suite=%2Faccueil" className="btn btn-contour-feuille">
            Se connecter
          </Link>
        </div>
      </section>
    );
  }

  let competences: number | null = null;
  try {
    const supabase = await creerClientServeur();
    const { data } = await supabase.from("profils").select("competences").eq("id", session.id).maybeSingle();
    competences = ((data as { competences?: string[] } | null)?.competences ?? []).length;
  } catch {
    competences = null;
  }
  const campus = await lireMonCampus();

  return (
    <section aria-labelledby="ac-bonjour" className="accueil-bonjour apparition">
      <h2 id="ac-bonjour" className="accueil-titre-geant">
        Salut {session.prenom} <span aria-hidden="true">👋</span>
      </h2>
      <p className="accueil-intro">{campus.statut === "ok" ? `Voici ce qui se passe sur le campus de ${libelleCampus(campus.campus)}.` : "Voici ce qui se passe sur ton campus."}</p>
      <ul className="raccourcis" aria-label="Raccourcis">
        <li>
          <Link href="/annonces/publier" className="raccourci raccourci-principal">
            <span aria-hidden="true" className="raccourci-emoji">
              ➕
            </span>
            <span className="raccourci-titre">Publier une annonce</span>
            <span className="raccourci-texte">Ce que tu proposes ou ce que tu cherches</span>
          </Link>
        </li>
        <li>
          <Link href="/demandes" className="raccourci">
            <span aria-hidden="true" className="raccourci-emoji">
              💬
            </span>
            <span className="raccourci-titre">Mes demandes</span>
            <span className="raccourci-texte">Reçues et envoyées, coordonnées après accord</span>
          </Link>
        </li>
        <li>
          <Link href="/profil/competences" className="raccourci" data-a-faire={competences === 0 || undefined}>
            <span aria-hidden="true" className="raccourci-emoji">
              ✨
            </span>
            <span className="raccourci-titre">{competences ? "Mes compétences" : "Ajoute tes compétences"}</span>
            <span className="raccourci-texte">
              {competences ? `${competences} sur ton profil public` : "Depuis ton CV ou à la main : les autres te trouveront"}
            </span>
          </Link>
        </li>
      </ul>
    </section>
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
            <li key={c.id}>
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
        <ul className="grille-annonces" aria-label="Dernières annonces">
          {lecture.annonces.slice(0, 6).map((a, i) => (
            <li key={a.id} className="apparition" style={{ animationDelay: `${i * 45}ms` }}>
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
