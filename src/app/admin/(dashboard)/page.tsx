import Link from "next/link";
import { dbConnect } from "@/lib/mongodb";
import { getDashboard } from "@/services/dashboard";
import { configDelais, getSettings } from "@/services/settings";
import { formatFCFA } from "@/lib/utils";
import { DELAI_LABELS, type Delai } from "@/lib/pricing-constants";
import { STATUT_COMMANDE_AFFICHE_LABELS, deriveStatutCommandeAffiche, type OrderStatus } from "@/lib/orderStatuses";
import { STATUT_PAIEMENT_AFFICHE_LABELS, deriveStatutPaiementAffiche } from "@/lib/paiement";
import StatutBadge from "@/components/admin/StatutBadge";
import { Carte, GraphiqueCA, LigneATraiter, ListeBarres, TuileKpi } from "@/components/admin/DashboardBlocs";
import FiltrePeriode from "@/components/admin/FiltrePeriode";
import { resoudrePeriode } from "@/lib/periodes";

// Toujours calculé à la demande : un tableau de bord figé au build n'aurait aucun sens.
export const dynamic = "force-dynamic";

const MOYENS: Record<string, string> = { mobile_money: "Paiement mobile", espece: "Espèces" };
const FORMAT_DATE = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Douala",
});

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const un = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const periode = resoudrePeriode({ periode: un(sp.periode), du: un(sp.du), au: un(sp.au) });

  await dbConnect();
  const [d, settings] = await Promise.all([getDashboard(periode), getSettings()]);
  const delais = configDelais(settings);
  const { courant, precedent } = d.totaux;
  const t = d.aTraiter;
  const totalATraiter = Object.values(t).reduce((s, l) => s + l.nombre, 0);
  const commandesPeriode = d.serie.reduce((s, j) => s + j.commandes, 0);
  const totalMoyens = d.parMoyen.reduce((s, m) => s + m.commandes, 0);
  const sousTitre = `Période ${periode.libelle}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-marine">Tableau de bord</h1>
          <p className="font-body text-sm text-ardoise">
            <span className="font-semibold text-marine first-letter:uppercase">{periode.libelle}</span>, comparé à :{" "}
            {periode.libellePrec}. Chiffre d&apos;affaires : commandes confirmées (payées, acompte versé ou en
            espèces), hors annulées et remboursées. Encaissé : sommes réellement reçues sur ces commandes.
          </p>
        </div>
        <FiltrePeriode actuelle={periode.id} du={periode.du} au={periode.au} />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <TuileKpi
          label="Chiffre d'affaires"
          valeur={formatFCFA(courant.ca)}
          courant={courant.ca}
          precedent={precedent.ca}
          detail={`vs ${formatFCFA(precedent.ca)}`}
        />
        <TuileKpi
          label="Encaissé"
          valeur={formatFCFA(courant.encaisse)}
          courant={courant.encaisse}
          precedent={precedent.encaisse}
          detail={courant.ca ? `${Math.round((courant.encaisse / courant.ca) * 100)} % du chiffre d'affaires` : "Aucune commande"}
        />
        <TuileKpi
          label="Reste à encaisser"
          valeur={formatFCFA(d.resteAEncaisser.montant)}
          detail={`${d.resteAEncaisser.commandes} commande(s) de la période`}
        />
        <TuileKpi
          label="Commandes"
          valeur={String(courant.commandes)}
          courant={courant.commandes}
          precedent={precedent.commandes}
          detail={`vs ${precedent.commandes}`}
        />
        <TuileKpi
          label="Panier moyen"
          valeur={formatFCFA(courant.panierMoyen)}
          courant={courant.panierMoyen}
          precedent={precedent.panierMoyen}
          detail={`vs ${formatFCFA(precedent.panierMoyen)}`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="order-2 xl:order-1 xl:col-span-2">
          <Carte
            className="flex h-full flex-col"
            titre={periode.granularite === "mois" ? "Chiffre d'affaires par mois" : "Chiffre d'affaires par jour"}
            sousTitre={`${commandesPeriode} commande${commandesPeriode > 1 ? "s" : ""} confirmée${commandesPeriode > 1 ? "s" : ""} · ${formatFCFA(d.serie.reduce((s, j) => s + j.ca, 0))}`}
          >
            <GraphiqueCA serie={d.serie} granularite={periode.granularite} />
          </Carte>
        </div>

        {/* En premier sur mobile : c'est le bloc sur lequel on agit. */}
        <div className="order-1 xl:order-2">
          <Carte
            className="h-full"
            titre="À traiter"
            sousTitre={
              totalATraiter === 0
                ? "Rien en attente, tout est à jour."
                : "En ce moment, toutes périodes confondues. Les plus anciennes en premier."
            }
          >
            <ul>
              <LigneATraiter
                label="Collectes sans livreur"
                aide="Commandes confirmées, aucun livreur assigné pour la collecte."
                {...t.collectesSansLivreur}
                lienTout="/admin/commandes?statut=COLLECTE_PLANIFIEE"
                urgent
              />
              <LigneATraiter
                label="Livraisons sans livreur"
                aide="Linge prêt, aucun livreur assigné pour la livraison."
                {...t.livraisonsSansLivreur}
                lienTout="/admin/commandes?statut=PRETE"
                urgent
              />
              <LigneATraiter
                label="Prix à proposer"
                aide="Articles hors catalogue en attente de prix."
                {...t.prixAProposer}
              />
              <LigneATraiter
                label="Paiements en attente depuis plus d'1 h"
                aide="Client parti sans payer ? À relancer ou annuler."
                {...t.paiementsEnAttente}
                lienTout="/admin/commandes?statut=EN_ATTENTE_PAIEMENT"
              />
              <LigneATraiter
                label="Incidents et collectes échouées"
                aide="À résoudre avec le client."
                {...t.incidents}
                lienTout="/admin/commandes?statut=INCIDENT"
                urgent
              />
            </ul>
          </Carte>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <TuileKpi
          label="Commandes reçues"
          valeur={String(d.activite.commandes)}
          detail="Toutes, y compris non payées"
        />
        <TuileKpi label="Collectes effectuées" valeur={String(d.activite.collectes)} />
        <TuileKpi label="Livraisons effectuées" valeur={String(d.activite.livraisons)} />
        <TuileKpi
          label="Réussite des paiements en ligne"
          valeur={d.paiementsEnLigne.taux === null ? "—" : `${d.paiementsEnLigne.taux} %`}
          detail={`${d.paiementsEnLigne.reussis} réussis sur ${d.paiementsEnLigne.tentatives}`}
        />
        <TuileKpi
          label="Nouveaux clients"
          valeur={String(d.nouveauxClients.courant)}
          courant={d.nouveauxClients.courant}
          precedent={d.nouveauxClients.precedent}
          detail={`${d.clientsActifs} clients actifs sur la période`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Carte titre="Articles les plus demandés" sousTitre={`${sousTitre}, en nombre de pièces`}>
          <ListeBarres
            vide="Aucune commande confirmée sur la période."
            lignes={d.topArticles.map((a) => ({
              libelle: a.nom,
              valeur: a.quantite,
              affichage: `${a.quantite} pcs`,
              detail: formatFCFA(a.ca),
            }))}
          />
        </Carte>
        <Carte titre="Commandes par zone" sousTitre={`${sousTitre}, zone de collecte`}>
          <ListeBarres
            vide="Aucune commande confirmée sur la période."
            lignes={d.parZone.map((z) => ({
              // « Zone A : village, bilonguè, … » → « Zone A » : la liste des quartiers est trop longue ici.
              libelle: z.nom.split(":")[0].trim(),
              valeur: z.commandes,
              affichage: String(z.commandes),
              detail: formatFCFA(z.ca),
            }))}
          />
        </Carte>
        <Carte titre="Délais et paiements" sousTitre={sousTitre}>
          <ListeBarres
            vide="Aucune commande confirmée sur la période."
            lignes={(["standard", "express", "premium"] as Delai[]).map((delai) => {
              const n = d.parDelai.find((x) => x.delai === delai)?.commandes ?? 0;
              return { libelle: `${DELAI_LABELS[delai].label} (${delais[delai].duree})`, valeur: n, affichage: String(n) };
            })}
          />
          <div className="mt-5 border-t border-ardoise/10 pt-4">
            <ListeBarres
              vide="—"
              lignes={d.parMoyen
                .filter((m) => m.methode)
                .map((m) => ({
                  libelle: MOYENS[m.methode as string] ?? String(m.methode),
                  valeur: m.commandes,
                  affichage: String(m.commandes),
                  detail: totalMoyens ? `${Math.round((m.commandes / totalMoyens) * 100)} %` : undefined,
                }))}
            />
          </div>
        </Carte>
      </div>

      <Carte
        titre="Dernières commandes de la période"
        action={
          <Link href="/admin/commandes" className="font-body text-xs font-semibold text-bleu hover:underline">
            Toutes les commandes
          </Link>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] font-body text-sm">
            <thead>
              <tr className="text-left text-xs text-ardoise">
                <th className="pb-2 font-semibold">Commande</th>
                <th className="pb-2 font-semibold">Client</th>
                <th className="pb-2 font-semibold">Date</th>
                <th className="pb-2 font-semibold">Statut</th>
                <th className="pb-2 font-semibold">Paiement</th>
                <th className="pb-2 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {d.dernieresCommandes.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-xs text-ardoise">
                    Aucune commande sur cette période.
                  </td>
                </tr>
              )}
              {d.dernieresCommandes.map((c) => (
                <tr key={c.id} className="border-t border-ardoise/10">
                  <td className="py-2">
                    <Link href={`/admin/commandes/${c.id}`} className="font-mono text-xs font-semibold text-bleu hover:underline">
                      {c.numero}
                    </Link>
                  </td>
                  <td className="py-2 text-encre">{c.client}</td>
                  <td className="py-2 text-xs text-ardoise">{FORMAT_DATE.format(new Date(c.createdAt))}</td>
                  <td className="py-2">
                    <StatutBadge
                      statut={deriveStatutCommandeAffiche(c.statut as OrderStatus)}
                      labels={STATUT_COMMANDE_AFFICHE_LABELS}
                    />
                  </td>
                  <td className="py-2">
                    <StatutBadge statut={deriveStatutPaiementAffiche(c)} labels={STATUT_PAIEMENT_AFFICHE_LABELS} />
                  </td>
                  <td className="py-2 text-right font-mono text-marine">{formatFCFA(c.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Carte>
    </div>
  );
}
