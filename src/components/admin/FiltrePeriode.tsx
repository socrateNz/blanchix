"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CalendarRange } from "lucide-react";
import { PERIODES, type PeriodeId } from "@/lib/periodes";

/**
 * Sélecteur de période du tableau de bord : la période est portée par l'URL (?periode=…),
 * donc partageable, conservée au rechargement, et lue côté serveur pour tous les calculs.
 */
export default function FiltrePeriode({ actuelle, du, au }: { actuelle: PeriodeId; du: string; au: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [enCours, demarrer] = useTransition();
  const [persoOuvert, setPersoOuvert] = useState(actuelle === "perso");
  const [debut, setDebut] = useState(du);
  const [fin, setFin] = useState(au);

  function aller(params: Record<string, string>) {
    demarrer(() => router.push(`${pathname}?${new URLSearchParams(params)}`, { scroll: false }));
  }

  return (
    <div className={`flex flex-col gap-2 transition-opacity ${enCours ? "opacity-60" : ""}`} aria-busy={enCours}>
      <div role="group" aria-label="Période" className="flex flex-wrap gap-1.5">
        {PERIODES.map((p) => {
          // Formulaire personnalisé ouvert : c'est lui qui est en cours de choix.
          const actif = persoOuvert ? p.id === "perso" : p.id === actuelle;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={actif}
              onClick={() => {
                if (p.id === "perso") return setPersoOuvert(true);
                setPersoOuvert(false);
                aller({ periode: p.id });
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-body text-xs font-semibold transition-colors ${
                actif
                  ? "bg-marine text-white"
                  : "bg-white text-ardoise ring-1 ring-marine/12 hover:text-marine hover:ring-marine/25"
              }`}
            >
              {p.id === "perso" && <CalendarRange className="h-3.5 w-3.5" />}
              {p.label}
            </button>
          );
        })}
      </div>

      {persoOuvert && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            aller({ periode: "perso", du: debut, au: fin });
          }}
          className="flex flex-wrap items-end gap-2 font-body text-xs"
        >
          <label className="flex flex-col gap-1 text-ardoise">
            Du
            <input
              type="date"
              required
              value={debut}
              max={fin || undefined}
              onChange={(e) => setDebut(e.target.value)}
              className="rounded-lg border border-marine/15 bg-white px-2.5 py-1.5 text-sm text-encre focus:border-bleu focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-ardoise">
            Au
            <input
              type="date"
              required
              value={fin}
              min={debut || undefined}
              onChange={(e) => setFin(e.target.value)}
              className="rounded-lg border border-marine/15 bg-white px-2.5 py-1.5 text-sm text-encre focus:border-bleu focus:outline-none"
            />
          </label>
          <button
            type="submit"
            className="rounded-lg bg-bleu px-3.5 py-2 text-xs font-bold text-white hover:brightness-105"
          >
            Appliquer
          </button>
        </form>
      )}
    </div>
  );
}
