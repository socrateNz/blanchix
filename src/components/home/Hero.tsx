import Link from "next/link";
import { Check } from "lucide-react";
import Container from "@/components/ui/Container";
import { buttonClasses } from "@/components/ui/Button";
import { formatFCFA } from "@/lib/utils";
import { DELAIS, DELAI_LABELS, type ConfigDelais } from "@/lib/pricing-constants";

export default function Hero({
  prixMin,
  livraisonGratuiteSeuil,
  delais,
}: {
  prixMin: number | null;
  livraisonGratuiteSeuil: number | null;
  delais: ConfigDelais;
}) {
  const atouts = [
    "Collecte et livraison à votre porte",
    "Paiement mobile ou en espèces",
    livraisonGratuiteSeuil ? `Livraison offerte dès ${formatFCFA(livraisonGratuiteSeuil)}` : "Suivi de commande en temps réel",
  ];

  return (
    <section>
      <Container className="grid items-center gap-10 pb-14 pt-28 sm:pt-32 lg:grid-cols-[1.15fr_0.85fr] lg:pb-20">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 font-body text-xs font-medium text-white/90 ring-1 ring-white/15">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan" />
            Pressing à domicile · Douala
          </span>
          <h1 className="mt-5 max-w-xl text-balance font-display text-[2rem] font-bold leading-[1.1] text-white sm:text-5xl">
            Votre linge lavé, repassé et rapporté chez vous.
          </h1>
          <p className="mt-4 max-w-lg font-body text-base leading-relaxed text-white/80">
            Un coursier passe le récupérer, notre atelier s&apos;en occupe, et nous vous le rapportons propre et plié.
            Vous n&apos;avez pas à vous déplacer.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/commander" className={buttonClasses("primary", "bg-white! text-marine! hover:bg-brume! px-7")}>
              Commander
            </Link>
            <a
              href="#tarifs"
              className="inline-flex items-center justify-center rounded-lg px-5 py-3 font-display text-sm font-bold text-white ring-1 ring-white/30 transition-colors hover:bg-white/10"
            >
              Voir les tarifs
            </a>
          </div>

          <ul className="mt-8 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-x-6">
            {atouts.map((a) => (
              <li key={a} className="flex items-center gap-2 font-body text-sm text-white/85">
                <Check className="h-4 w-4 shrink-0 text-cyan" strokeWidth={2.5} />
                {a}
              </li>
            ))}
          </ul>
        </div>

        {/* Repère concret (vraies données) plutôt qu'une illustration générique. */}
        <div className="rounded-2xl bg-white p-6 shadow-lg">
          {prixMin !== null && (
            <div className="border-b border-marine/10 pb-5">
              <p className="font-body text-xs font-medium uppercase tracking-wider text-ardoise">À partir de</p>
              <p className="mt-1 font-display text-3xl font-bold text-marine">
                {formatFCFA(prixMin)}
                <span className="ml-1.5 font-body text-sm font-normal text-ardoise">la pièce</span>
              </p>
            </div>
          )}
          <p className="pt-5 font-body text-xs font-medium uppercase tracking-wider text-ardoise">Délai au choix</p>
          <ul className="mt-3 flex flex-col gap-2.5">
            {DELAIS.map((d) => (
              <li key={d} className="flex items-baseline justify-between gap-4 font-body text-sm">
                <span className="font-semibold text-marine">{DELAI_LABELS[d].label}</span>
                <span className="flex-1 border-b border-dotted border-ardoise/25" />
                <span className="text-encre">{delais[d].duree}</span>
                <span className="w-20 text-right text-xs text-ardoise">
                  {delais[d].majorationPourcent === 0 ? "tarif de base" : `+${delais[d].majorationPourcent} %`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
