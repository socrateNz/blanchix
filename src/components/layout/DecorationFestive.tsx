"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { useFeteActive } from "@/hooks/useFeteActive";

const CLE_FERMETURE = "blanchix-fete-fermee";
const NB_PARTICULES = 42;

/** Nombre pseudo-aléatoire stable dans [0, 1[ (pas de Math.random au rendu → pas d'écart serveur/client). */
function hasard(i: number, n: number): number {
  const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Thème festif automatique : bandeau + particules qui tombent pendant la période de chaque
 * fête (voir src/lib/fetes.ts), puis disparition d'elle-même.
 *
 * Aperçu sans attendre la date : ajouter ?fete=noel (ou nouvel-an, saint-valentin, paques,
 * fete-travail, fete-nationale) à n'importe quelle URL du site ; ?fete=aucune désactive.
 */
export default function DecorationFestive() {
  const pathname = usePathname();
  const actif = useFeteActive();
  const [fermeePour, setFermeePour] = useState<string | null>(null);

  useEffect(() => {
    Promise.resolve().then(() =>
      setFermeePour(localStorage.getItem(CLE_FERMETURE)),
    );
  }, []);

  // Pas de décoration pendant la commande : rien ne doit distraire du tunnel.
  if (!actif || pathname.startsWith("/commander")) return null;
  const { fete, annee, apercu } = actif;
  const cle = `${fete.id}-${annee}`;
  // La croix ne masque que le message : la neige et le bonnet restent jusqu'à la fin de la fête.
  const messageFerme = !apercu && fermeePour === cle;

  function fermer() {
    localStorage.setItem(CLE_FERMETURE, cle);
    setFermeePour(cle);
  }

  return (
    <>
      {!messageFerme && (
        <div
          role="status"
          className="relative z-10 flex items-center justify-center gap-3 px-10 py-2 text-center font-body text-xs font-semibold text-white sm:text-sm"
          style={{
            background: fete.degrade,
            textShadow: "0 1px 2px rgba(0,0,0,0.35)",
          }}
        >
          <span>{fete.message(annee)}</span>
          <button
            type="button"
            onClick={fermer}
            aria-label="Masquer le message"
            className="absolute right-2 rounded-full p-1 text-white/80 hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Particules seulement sur l'accueil, pour rester discret ailleurs. */}
      {pathname === "/" && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
        >
          {Array.from({ length: NB_PARTICULES }, (_, i) => {
            const duree = 10 + hasard(i, 4) * 12;
            return (
              <span
                key={i}
                className="fete-particule"
                style={
                  {
                    left: `${hasard(i, 1) * 100}%`,
                    color:
                      fete.couleurs[
                        Math.floor(hasard(i, 7) * fete.couleurs.length)
                      ],
                    fontSize: `${8 + hasard(i, 2) * 14}px`,
                    opacity: 0.4 + hasard(i, 3) * 0.45,
                    animationDuration: `${duree}s`,
                    // Délai négatif réparti sur toute la durée : la page est déjà « pleine »
                    // dès l'arrivée, à toutes les hauteurs, au lieu d'une vague qui démarre en haut.
                    animationDelay: `-${hasard(i, 5) * duree}s`,
                    "--derive": `${(hasard(i, 6) - 0.5) * 160}px`,
                  } as React.CSSProperties
                }
              >
                {
                  fete.particules[
                    Math.floor(hasard(i, 8) * fete.particules.length)
                  ]
                }
              </span>
            );
          })}
        </div>
      )}
    </>
  );
}
