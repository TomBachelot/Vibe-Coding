"use client";

import { useEffect } from "react";
import { actualiserBadge } from "../app/badge";

// Posé par une page qui vient de marquer un élément comme vu : une seule actualisation à l'affichage, pour que le
// badge de l'en-tête s'éteigne (C6). Après l'actualisation, la page ne le pose plus.
export default function ActualiserBadge() {
  useEffect(() => {
    void actualiserBadge();
  }, []);
  return null;
}
