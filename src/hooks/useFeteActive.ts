"use client";

import { useEffect, useState } from "react";
import { FETES, cleDouala, feteActive, type Fete } from "@/lib/fetes";

export interface FeteEnCours {
  fete: Fete;
  annee: number;
  /** true si forcée par ?fete=… dans l'URL (aperçu). */
  apercu: boolean;
}

/**
 * Fête en cours selon la date de Douala, calculée dans le navigateur (jamais figée dans une
 * page en cache), revérifiée chaque heure. ?fete=<id> force un aperçu, ?fete=aucune désactive.
 */
export function useFeteActive(): FeteEnCours | null {
  const [actif, setActif] = useState<FeteEnCours | null>(null);

  useEffect(() => {
    function calculer() {
      const force = new URLSearchParams(window.location.search).get("fete");
      if (force) {
        const f = FETES.find((x) => x.id === force);
        setActif(f ? { fete: f, annee: Math.floor(cleDouala(new Date()) / 10000), apercu: true } : null);
        return;
      }
      const r = feteActive();
      setActif(r ? { ...r, apercu: false } : null);
    }
    Promise.resolve().then(calculer);
    const minuterie = setInterval(calculer, 3_600_000);
    return () => clearInterval(minuterie);
  }, []);

  return actif;
}
