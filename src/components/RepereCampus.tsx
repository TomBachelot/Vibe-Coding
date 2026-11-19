// Repère des cartes postales des campus (19/11) : une épingle dessinée dans une pastille de la couleur du campus.
// Décoratif : le nom du campus, écrit à côté, suffit aux lecteurs d'écran.
export default function RepereCampus() {
  return (
    <span aria-hidden="true" className="tuile-campus-repere">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
        <circle cx="12" cy="9.5" r="2.5" />
      </svg>
    </span>
  );
}
