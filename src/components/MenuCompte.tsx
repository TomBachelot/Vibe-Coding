"use client";

import Link from "next/link";
import { use } from "react";
import type { Compte } from "../lib/compte";

// Le compte de l'en-tête, lu au moment de la visite (la promesse vient du serveur). Visiteur : « Se connecter ».
// Connecté : le prénom ouvre un petit menu (Mon profil, Mes demandes, Se déconnecter).
// La déconnexion est un vrai envoi (POST) : un lien préchargé ne peut pas déconnecter tout seul.

function Deconnexion({ className }: { className?: string }) {
  return (
    <form method="post" action="/auth/deconnexion">
      <button type="submit" className={className}>
        Se déconnecter
      </button>
    </form>
  );
}

// Ordinateur : à droite du bouton soleil/lune
export function CompteEntete({ compte }: { compte: Promise<Compte | null> }) {
  const c = use(compte);
  if (!c) return <LienConnexion />;
  return (
    <details className="menu-compte relative hidden md:block">
      <summary className="btn btn-contour btn-petit">
        <span className="prenom-compte">{c.prenom}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="chevron">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="menu-panneau">
        <Link href="/profil">Mon profil</Link>
        <Link href="/demandes">Mes demandes</Link>
        <Deconnexion />
      </div>
    </details>
  );
}

// « Se connecter » sur ordinateur, tel qu'il était (aussi affiché en attendant la réponse du serveur)
export function LienConnexion() {
  return (
    <Link href="/connexion" className="btn btn-contour btn-petit hidden md:inline-flex">
      Se connecter
    </Link>
  );
}

// Téléphone : dernière entrée du menu
export function CompteMenuMobile({ compte }: { compte: Promise<Compte | null> }) {
  const c = use(compte);
  if (!c) return <Link href="/connexion">Se connecter</Link>;
  return (
    <>
      {/* Le prénom mène au profil (07/11, ton choix : le prénom ou « Mon profil », pas les deux) */}
      <Link href="/profil" className="menu-prenom-lien">
        <span className="sr-only">Mon profil : </span>
        {c.prenom}
      </Link>
      <Link href="/demandes">Mes demandes</Link>
      <Deconnexion />
    </>
  );
}
