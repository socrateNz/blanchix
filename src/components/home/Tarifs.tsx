import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Container from "@/components/ui/Container";
import { formatFCFA } from "@/lib/utils";

const NB_AFFICHES = 10;

export default function Tarifs({
  articles,
  zones,
  livraisonGratuiteSeuil,
}: {
  articles: { nom: string; prix: number }[];
  zones: { nom: string; quartiers: string; prix: number }[];
  livraisonGratuiteSeuil: number | null;
}) {
  if (articles.length === 0 && zones.length === 0) return null;

  return (
    <section id="tarifs" className="scroll-mt-24 border-t border-marine/10 py-14 sm:py-20">
      <Container className="grid gap-12 lg:grid-cols-[1.3fr_1fr]">
        {articles.length > 0 && (
          <div>
            <h2 className="font-display text-2xl font-bold text-marine sm:text-3xl">Tarifs</h2>
            <p className="mt-1 font-body text-sm text-ardoise">Prix à la pièce, lavage et repassage compris.</p>
            <ul className="mt-6 grid gap-x-10 sm:grid-cols-2">
              {articles.slice(0, NB_AFFICHES).map((a) => (
                <li key={a.nom} className="flex items-baseline gap-3 border-b border-marine/8 py-2.5 font-body text-sm">
                  <span className="inline-block text-encre first-letter:uppercase">{a.nom}</span>
                  <span className="flex-1" />
                  <span className="font-mono text-marine">{formatFCFA(a.prix)}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/commander"
              className="mt-5 inline-flex items-center gap-1.5 font-body text-sm font-semibold text-bleu hover:underline"
            >
              {articles.length > NB_AFFICHES ? `Voir les ${articles.length} articles et commander` : "Commander"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}

        {zones.length > 0 && (
          <div>
            <h2 className="font-display text-2xl font-bold text-marine sm:text-3xl">Zones desservies</h2>
            <p className="mt-1 font-body text-sm text-ardoise">
              Frais de collecte et livraison par zone
              {livraisonGratuiteSeuil ? `, offerts dès ${formatFCFA(livraisonGratuiteSeuil)} de commande.` : "."}
            </p>
            <ul className="mt-6 flex flex-col">
              {zones.map((z) => (
                <li key={z.nom} className="border-b border-marine/8 py-3">
                  <div className="flex items-baseline justify-between gap-3 font-body text-sm">
                    <span className="font-semibold text-marine">{z.nom}</span>
                    <span className="font-mono text-marine">{formatFCFA(z.prix)}</span>
                  </div>
                  {z.quartiers && <p className="mt-0.5 font-body text-xs leading-relaxed text-ardoise">{z.quartiers}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Container>
    </section>
  );
}
