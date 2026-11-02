import { lireNotifications } from "../lib/notifications";

// Badge des notifications (C6) : un rond citron avec le nombre, annoncé aux lecteurs d'écran. Rien s'il n'y en a pas.
export default async function BadgeNotifications() {
  const n = await lireNotifications();
  if (n <= 0) return null;
  return (
    <span className="badge-notif">
      <span aria-hidden="true">{n > 9 ? "9+" : n}</span>
      <span className="sr-only">{`, ${n} nouveauté${n > 1 ? "s" : ""}`}</span>
    </span>
  );
}
