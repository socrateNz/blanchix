"use client";

import { usePathname } from "next/navigation";
import { Check } from "lucide-react";

const ETAPES = [
  { slug: "panier", label: "Panier" },
  { slug: "adresse", label: "Collecte" },
  { slug: "paiement", label: "Confirmation" },
];

export default function WizardStepper() {
  const pathname = usePathname();
  const currentIndex = ETAPES.findIndex((e) => pathname?.includes(e.slug));

  return (
    <ol className="flex items-start" aria-label="Étapes de la commande">
      {ETAPES.map((etape, index) => {
        const statut = index < currentIndex ? "fait" : index === currentIndex ? "en_cours" : "a_venir";
        return (
          <li
            key={etape.slug}
            aria-current={statut === "en_cours" ? "step" : undefined}
            className="relative flex flex-1 flex-col items-center gap-1.5"
          >
            {/* Trait de liaison vers l'étape précédente */}
            {index > 0 && (
              <span
                aria-hidden="true"
                className={`absolute top-[13px] h-0.5 rounded-full ${
                  statut === "a_venir" ? "bg-marine/10" : "bg-bleu"
                }`}
                // Du bord droit du rond précédent au bord gauche de celui-ci (ronds de 28 px + 8 px d'air).
                style={{ right: "calc(50% + 22px)", width: "calc(100% - 44px)" }}
              />
            )}
            <span
              className={`relative flex h-7 w-7 items-center justify-center rounded-full font-display text-xs font-bold transition-colors ${
                statut === "en_cours"
                  ? "bg-bleu text-white ring-4 ring-bleu/15"
                  : statut === "fait"
                    ? "bg-bleu text-white"
                    : "bg-white text-ardoise/70 ring-1 ring-marine/15"
              }`}
            >
              {statut === "fait" ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : index + 1}
            </span>
            <span
              className={`text-center font-body text-xs ${
                statut === "a_venir" ? "text-ardoise/70" : "font-semibold text-marine"
              }`}
            >
              {etape.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
