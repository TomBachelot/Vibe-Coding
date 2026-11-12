"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

// vitesse : lecture plus lente pour une vidéo calme (1 = vitesse normale)
type Props = { src: string; poster?: string; className?: string; etiquette: string; vitesse?: number };

const MOINS_DE_MOUVEMENT = "(prefers-reduced-motion: reduce)";

function abonner(rappel: () => void) {
  if (typeof window.matchMedia !== "function") return () => undefined;
  const requete = window.matchMedia(MOINS_DE_MOUVEMENT);
  requete.addEventListener("change", rappel);
  return () => requete.removeEventListener("change", rappel);
}

const moinsDeMouvement = () => typeof window.matchMedia === "function" && window.matchMedia(MOINS_DE_MOUVEMENT).matches;

// Vidéo de fond décorative (accueil, 12/11) : muette, en boucle, lue seulement quand elle est à l'écran. Un bouton
// la met en pause (toute animation de plus de 5 s doit pouvoir s'arrêter) ; si l'appareil demande moins de
// mouvement, elle ne démarre pas et l'image d'attente reste. Sans JavaScript : l'image d'attente. Comme le bouton
// pause de la 3D : nom constant, état annoncé par aria-pressed.
export default function VideoFond({ src, poster, className = "", etiquette, vitesse = 1 }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const reduit = useSyncExternalStore(abonner, moinsDeMouvement, () => false);
  // null tant que la personne n'a rien choisi : on suit alors le réglage de l'appareil
  const [choix, setChoix] = useState<boolean | null>(null);
  const enPause = choix ?? reduit;

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.defaultPlaybackRate = vitesse;
    v.playbackRate = vitesse;
    if (enPause) {
      v.pause();
      return;
    }
    if (typeof IntersectionObserver === "undefined") return;
    const vu = new IntersectionObserver(
      ([entree]) => {
        if (entree?.isIntersecting) v.play().catch(() => setChoix(true));
        else v.pause();
      },
      { threshold: 0.15 },
    );
    vu.observe(v);
    return () => vu.disconnect();
  }, [enPause, vitesse]);

  function basculer() {
    if (enPause) video.current?.play().catch(() => undefined);
    setChoix(!enPause);
  }

  return (
    <>
      <video ref={video} className={className} muted loop playsInline preload="metadata" poster={poster} aria-hidden="true" tabIndex={-1}>
        <source src={src} type="video/mp4" />
      </video>
      <button type="button" onClick={basculer} aria-pressed={enPause} className="bouton-video">
        {enPause ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M8 5.5v13l11-6.5z" />
          </svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <rect x="6.5" y="5" width="4" height="14" rx="1.2" />
            <rect x="13.5" y="5" width="4" height="14" rx="1.2" />
          </svg>
        )}
        <span className="sr-only">{`Mettre en pause la vidéo : ${etiquette}`}</span>
      </button>
    </>
  );
}
