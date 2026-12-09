import Order from "@/models/Order";
import Payment from "@/models/Payment";
import User from "@/models/User";
import { STATUTS_PAYES } from "@/services/kpis";
import { cleJourDouala, type Periode } from "@/lib/periodes";

// Le Cameroun est à UTC+1 toute l'année (pas d'heure d'été) : bornes de jour/mois calculées sur
// ce décalage fixe plutôt que sur le fuseau du processus Node, qui peut différer (PC de dev, CI).
const FUSEAU = "Africa/Douala";
const DECALAGE_MS = 60 * 60 * 1000;
const JOUR_MS = 24 * 60 * 60 * 1000;

// Commandes "confirmées" (payées, ou espèces confirmées) : base du chiffre d'affaires, même
// définition que le KPI historique (src/services/kpis.ts).
const confirmee = { statut: { $in: STATUTS_PAYES } };

// Montant réellement encaissé sur une commande (même règle que soldeCommande, src/lib/paiement.ts) :
// somme des versements s'il y en a, sinon tout le total si le paiement est réussi, sinon 0.
// Une commande remboursée n'a rien rapporté.
const MONTANT_ENCAISSE = {
  $cond: [
    { $eq: ["$paiement.statut", "rembourse"] },
    0,
    {
      $cond: [
        { $gt: [{ $size: { $ifNull: ["$versements", []] } }, 0] },
        { $sum: "$versements.montant" },
        { $cond: [{ $eq: ["$paiement.statut", "reussi"] }, "$total", 0] },
      ],
    },
  ],
};

async function totauxPeriode(debut: Date, fin: Date) {
  const [r] = await Order.aggregate<{ ca: number; encaisse: number; commandes: number }>([
    { $match: { ...confirmee, createdAt: { $gte: debut, $lt: fin } } },
    { $group: { _id: null, ca: { $sum: "$total" }, encaisse: { $sum: MONTANT_ENCAISSE }, commandes: { $sum: 1 } } },
  ]);
  const ca = r?.ca ?? 0;
  const commandes = r?.commandes ?? 0;
  return { ca, encaisse: r?.encaisse ?? 0, commandes, panierMoyen: commandes ? Math.round(ca / commandes) : 0 };
}

type CommandeCourte = { id: string; numero: string };

async function aTraiter(filtre: Record<string, unknown>) {
  const [nombre, exemples] = await Promise.all([
    Order.countDocuments(filtre),
    Order.find(filtre).sort({ createdAt: 1 }).limit(3).select("numero").lean(),
  ]);
  return {
    nombre,
    // Les plus anciennes d'abord : ce sont celles qui attendent depuis le plus longtemps.
    exemples: exemples.map((o) => ({ id: String(o._id), numero: o.numero })) as CommandeCourte[],
  };
}

/** Données du tableau de bord admin (section 12.1), toutes calculées à la demande. */
export async function getDashboard(periode: Periode) {
  const maintenant = new Date();
  const { debut, fin, debutPrec, finPrec } = periode;
  const ilYaUneHeure = new Date(maintenant.getTime() - DECALAGE_MS);
  const dansPeriode = { $gte: debut, $lt: fin };

  // Toutes les données filtrées sur la période choisie, sauf « À traiter » (tâches en cours,
  // indépendantes de la période).
  const recent = { ...confirmee, createdAt: dansPeriode };

  const [
    moisCourant,
    moisPrecedent,
    nouveauxClients,
    nouveauxClientsPrec,
    clientsActifs,
    commandesDuJour,
    collectesDuJour,
    livraisonsDuJour,
    parJour,
    paiementsEnLigne,
    especes,
    paiementsEnAttente,
    collectesSansLivreur,
    livraisonsSansLivreur,
    prixAProposer,
    incidents,
    topArticles,
    parZone,
    parDelai,
    parMoyen,
    dernieres,
  ] = await Promise.all([
    totauxPeriode(debut, fin),
    totauxPeriode(debutPrec, finPrec),
    User.countDocuments({ role: "client", createdAt: dansPeriode }),
    User.countDocuments({ role: "client", createdAt: { $gte: debutPrec, $lt: finPrec } }),
    Order.distinct("client", { createdAt: dansPeriode }),
    Order.countDocuments({ createdAt: dansPeriode }),
    Order.countDocuments({ statusHistory: { $elemMatch: { statut: "COLLECTEE", date: dansPeriode } } }),
    Order.countDocuments({ statusHistory: { $elemMatch: { statut: "LIVREE", date: dansPeriode } } }),
    Order.aggregate<{ _id: string; ca: number; commandes: number }>([
      { $match: recent },
      {
        $group: {
          _id: {
            $dateToString: {
              format: periode.granularite === "mois" ? "%Y-%m" : "%Y-%m-%d",
              date: "$createdAt",
              timezone: FUSEAU,
            },
          },
          ca: { $sum: "$total" },
          commandes: { $sum: 1 },
        },
      },
    ]),
    Payment.aggregate<{ _id: string; n: number }>([
      { $match: { createdAt: dansPeriode, statut: { $in: ["reussi", "echoue", "expire"] } } },
      { $group: { _id: "$statut", n: { $sum: 1 } } },
    ]),
    // Reste à encaisser sur les commandes de la période (espèces à percevoir, acomptes…).
    Order.aggregate<{ montant: number; commandes: number }>([
      { $match: { ...recent, "paiement.statut": { $ne: "rembourse" } } },
      { $project: { reste: { $subtract: ["$total", MONTANT_ENCAISSE] } } },
      { $match: { reste: { $gt: 0 } } },
      { $group: { _id: null, montant: { $sum: "$reste" }, commandes: { $sum: 1 } } },
    ]),
    aTraiter({ statut: "EN_ATTENTE_PAIEMENT", createdAt: { $lt: ilYaUneHeure } }),
    aTraiter({ statut: "COLLECTE_PLANIFIEE", livreurCollecte: null }),
    aTraiter({ statut: { $in: ["PRETE", "EN_LIVRAISON"] }, livreurLivraison: null }),
    aTraiter({
      "articlesPersonnalises.statut": "en_attente_prix",
      statut: { $nin: ["ANNULEE", "REMBOURSEE", "LIVREE", "PAIEMENT_ECHOUE"] },
    }),
    aTraiter({ statut: { $in: ["INCIDENT", "COLLECTE_ECHOUEE"] } }),
    Order.aggregate<{ _id: string; quantite: number; ca: number }>([
      { $match: recent },
      { $unwind: "$articles" },
      {
        $group: {
          _id: "$articles.nom",
          quantite: { $sum: "$articles.quantite" },
          ca: { $sum: { $multiply: ["$articles.quantite", "$articles.prixUnitaire"] } },
        },
      },
      { $sort: { quantite: -1 } },
      { $limit: 6 },
    ]),
    Order.aggregate<{ _id: string; commandes: number; ca: number }>([
      { $match: recent },
      { $group: { _id: "$adresseCollecte.zoneNom", commandes: { $sum: 1 }, ca: { $sum: "$total" } } },
      { $sort: { commandes: -1 } },
    ]),
    Order.aggregate<{ _id: string; commandes: number }>([
      { $match: recent },
      { $group: { _id: "$delai", commandes: { $sum: 1 } } },
    ]),
    Order.aggregate<{ _id: string | null; commandes: number }>([
      { $match: recent },
      { $group: { _id: "$paiement.methode", commandes: { $sum: 1 } } },
    ]),
    Order.find({ createdAt: dansPeriode }).sort({ createdAt: -1 }).limit(8).populate("client", "nom").select("numero statut total createdAt client paiement").lean(),
  ]);

  // Série continue sur la période : les jours (ou mois) sans commande valent 0, pas de trou.
  const indexJours = new Map(parJour.map((j) => [j._id, j]));
  const cles: string[] = [];
  for (let t = debut.getTime(); t < fin.getTime(); t += JOUR_MS) {
    const cle = cleJourDouala(new Date(t));
    const c = periode.granularite === "mois" ? cle.slice(0, 7) : cle;
    if (cles[cles.length - 1] !== c) cles.push(c);
  }
  const serie = cles.map((cle) => {
    const j = indexJours.get(cle);
    return { date: cle, ca: j?.ca ?? 0, commandes: j?.commandes ?? 0 };
  });

  const enLigne = Object.fromEntries(paiementsEnLigne.map((p) => [p._id, p.n]));
  const tentativesTerminees = (enLigne.reussi ?? 0) + (enLigne.echoue ?? 0) + (enLigne.expire ?? 0);

  return {
    totaux: { courant: moisCourant, precedent: moisPrecedent },
    nouveauxClients: { courant: nouveauxClients, precedent: nouveauxClientsPrec },
    clientsActifs: clientsActifs.length,
    activite: { commandes: commandesDuJour, collectes: collectesDuJour, livraisons: livraisonsDuJour },
    serie,
    paiementsEnLigne: {
      reussis: enLigne.reussi ?? 0,
      tentatives: tentativesTerminees,
      taux: tentativesTerminees ? Math.round(((enLigne.reussi ?? 0) / tentativesTerminees) * 100) : null,
    },
    resteAEncaisser: { montant: especes[0]?.montant ?? 0, commandes: especes[0]?.commandes ?? 0 },
    aTraiter: { paiementsEnAttente, collectesSansLivreur, livraisonsSansLivreur, prixAProposer, incidents },
    topArticles: topArticles.map((a) => ({ nom: a._id, quantite: a.quantite, ca: a.ca })),
    parZone: parZone.map((z) => ({ nom: z._id ?? "—", commandes: z.commandes, ca: z.ca })),
    parDelai: parDelai.map((d) => ({ delai: d._id, commandes: d.commandes })),
    parMoyen: parMoyen.map((m) => ({ methode: m._id, commandes: m.commandes })),
    dernieresCommandes: dernieres.map((o) => ({
      id: String(o._id),
      numero: o.numero,
      statut: o.statut,
      total: o.total,
      createdAt: o.createdAt,
      client: (o.client as unknown as { nom?: string } | null)?.nom ?? "—",
      paiement: o.paiement ? { methode: o.paiement.methode ?? null, statut: o.paiement.statut ?? null } : null,
    })),
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboard>>;
