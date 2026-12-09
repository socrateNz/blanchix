"use client";

import { use, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { MessageCircle } from "lucide-react";
import { api } from "@/lib/axios";
import { formatFCFA } from "@/lib/utils";
import { formatZoneAdresse } from "@/lib/adresse";
import { construireLienWhatsapp } from "@/lib/whatsapp";
import { DELAI_LABELS } from "@/lib/pricing-constants";
import {
  PROCHAINE_ETAPE,
  STATUT_LABELS,
  STATUTS_ANNULABLES,
  STATUTS_REMBOURSABLES,
  STATUT_COMMANDE_AFFICHE_LABELS,
  deriveStatutCommandeAffiche,
  type OrderStatus,
} from "@/lib/orderStatuses";
import Button, { buttonClasses } from "@/components/ui/Button";
import { inputClasses } from "@/components/ui/Field";
import StatutBadge from "@/components/admin/StatutBadge";
import AssignerLivreurDialog from "@/components/admin/AssignerLivreurDialog";
import ImprimerTicketButton from "@/components/admin/ImprimerTicketButton";
import VersementsCard, {
  type VersementAdmin,
} from "@/components/admin/VersementsCard";
import {
  MOYEN_PAIEMENT_LABELS,
  STATUT_PAIEMENT_LABELS,
  STATUT_PAIEMENT_AFFICHE_LABELS,
  deriveStatutPaiementAffiche,
} from "@/lib/paiement";

interface CommandeDetail {
  id: string;
  numero: string;
  statut: OrderStatus;
  client: { nom: string; telephone: string; email: string } | null;
  articles: { nom: string; prixUnitaire: number; quantite: number }[];
  articlesPersonnalises: {
    nom: string;
    quantiteEstimee: number;
    statut: string;
    prixPropose: number | null;
  }[];
  adresseCollecte: {
    zoneNom?: string;
    lieuDit?: string;
    quartier?: string;
    rue?: string;
    instructions?: string;
  };
  adresseLivraison: {
    zoneNom?: string;
    lieuDit?: string;
    quartier?: string;
    rue?: string;
    instructions?: string;
  };
  creneauCollecte: { date: string; plageHoraire: string } | null;
  creneauLivraison: { date: string; plageHoraire: string } | null;
  livreurCollecte: { nom: string; prenom?: string; whatsapp?: string } | null;
  livreurLivraison: { nom: string; prenom?: string; whatsapp?: string } | null;
  delai: keyof typeof DELAI_LABELS;
  notesClient?: string;
  sousTotal: number;
  fraisLivraison: number;
  majorationDelai: number;
  reduction: number;
  total: number;
  statusHistory: { statut: OrderStatus; date: string; commentaire?: string }[];
  paiement?: {
    methode: string | null;
    statut: string | null;
    montant: number | null;
  } | null;
  paiements: {
    id: string;
    methode: string;
    montant: number;
    statut: string;
    referenceExterne?: string;
  }[];
  versements?: VersementAdmin[];
  createdAt: string;
}

export default function AdminCommandeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const queryClient = useQueryClient();
  const [commentaire, setCommentaire] = useState("");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-commande", id],
    queryFn: async () => {
      const { data } = await api.get<CommandeDetail>(`/admin/orders/${id}`);
      return data;
    },
  });

  const transition = useMutation({
    mutationFn: async (
      action: "etape_suivante" | "annuler" | "rembourser" | "marquer_paye",
    ) => {
      await api.patch(`/admin/orders/${id}`, {
        action,
        commentaire: commentaire || undefined,
      });
    },
    onSuccess: () => {
      setCommentaire("");
      queryClient.invalidateQueries({ queryKey: ["admin-commande", id] });
    },
  });

  // Revérifie réellement le statut auprès de Codees (contrairement au "Payer" du tableau des
  // commandes, une simple bascule administrative) — c'est la variante "par l'api de paiement"
  // demandée pour cette page de détail.
  const verifierPaiement = useMutation({
    mutationFn: async () => {
      const { data } = await api.patch<{
        statut: OrderStatus;
        statutPaiement: string;
      }>(`/admin/orders/${id}`, {
        action: "verifier_paiement",
      });
      return data;
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["admin-commande", id] });
      window.alert(
        `Statut du paiement chez Codees : ${STATUT_PAIEMENT_LABELS[result.statutPaiement] ?? result.statutPaiement}`,
      );
    },
  });

  if (isLoading)
    return <p className="font-body text-sm text-ardoise">Chargement…</p>;
  if (isError || !data)
    return (
      <p className="font-body text-sm text-alerte">Commande introuvable.</p>
    );

  const prochaineEtape = PROCHAINE_ETAPE[data.statut];
  const peutAnnuler = STATUTS_ANNULABLES.includes(data.statut);
  const peutRembourser = STATUTS_REMBOURSABLES.includes(data.statut);
  const peutMarquerPaye =
    data.paiement?.methode === "espece" &&
    data.paiement?.statut === "a_percevoir";

  // "Choix libre" du destinataire (pas de numéro fixé, l'admin choisit à qui l'envoyer une fois
  // WhatsApp ouvert) — construireLienWhatsapp("", ...) produit https://wa.me/?text=..., qui
  // ouvre WhatsApp sur le sélecteur de contact plutôt qu'une conversation précise.
  const lignesArticles = [
    ...data.articles.map(
      (a) =>
        `- ${a.nom} × ${a.quantite} — ${formatFCFA(a.prixUnitaire * a.quantite)}`,
    ),
    ...data.articlesPersonnalises.map(
      (a) =>
        `- ${a.nom} × ${a.quantiteEstimee} (hors catalogue, ${a.prixPropose != null ? formatFCFA(a.prixPropose) : "prix à confirmer"})`,
    ),
  ].join("\n");
  const messagePartage = [
    `📦 Commande ${data.numero}`,
    "",
    data.client
      ? `Client : ${data.client.nom} (${data.client.telephone})`
      : null,
    `Statut : ${STATUT_COMMANDE_AFFICHE_LABELS[deriveStatutCommandeAffiche(data.statut)].label} — Paiement : ${STATUT_PAIEMENT_AFFICHE_LABELS[deriveStatutPaiementAffiche(data)].label}`,
    "",
    "Articles :",
    lignesArticles,
    "",
    `Collecte : ${formatZoneAdresse(data.adresseCollecte)}`,
    `Livraison : ${formatZoneAdresse(data.adresseLivraison)}`,
    `Délai : ${DELAI_LABELS[data.delai]?.label ?? data.delai}`,
    "",
    `Sous-total : ${formatFCFA(data.sousTotal)}`,
    `Livraison : ${formatFCFA(data.fraisLivraison)}`,
    `Majoration délai : ${formatFCFA(data.majorationDelai)}`,
    `Total : ${formatFCFA(data.total)}`,
    data.paiement?.methode ? "" : null,
    data.paiement?.methode
      ? `Reçu : ${typeof window !== "undefined" ? window.location.origin : ""}/api/orders/${data.id}/recu`
      : null,
  ]
    .filter((ligne) => ligne !== null)
    .join("\n");

  const moyenPaiement =
    data.paiement?.methode ??
    data.paiements[data.paiements.length - 1]?.methode;
  const ticket = {
    numero: data.numero,
    createdAt: data.createdAt,
    client: data.client,
    articles: data.articles,
    articlesPersonnalises: data.articlesPersonnalises,
    delaiLabel: DELAI_LABELS[data.delai]?.label ?? data.delai,
    collecte: formatZoneAdresse(data.adresseCollecte),
    livraison: formatZoneAdresse(data.adresseLivraison),
    instructionsCollecte: data.adresseCollecte.instructions,
    instructionsLivraison: data.adresseLivraison.instructions,
    notesClient: data.notesClient,
    sousTotal: data.sousTotal,
    fraisLivraison: data.fraisLivraison,
    majorationDelai: data.majorationDelai,
    reduction: data.reduction,
    total: data.total,
    paiementLabel:
      STATUT_PAIEMENT_AFFICHE_LABELS[deriveStatutPaiementAffiche(data)].label,
    versements: data.versements ?? [],
    paiementStatut: data.paiement?.statut ?? null,
    moyenPaiementLabel: moyenPaiement
      ? (MOYEN_PAIEMENT_LABELS[moyenPaiement] ?? moyenPaiement)
      : undefined,
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-marine">
            {data.numero}
          </h1>
          <p className="font-body text-xs text-ardoise">
            Créée le {new Date(data.createdAt).toLocaleString("fr-FR")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatutBadge
            statut={deriveStatutCommandeAffiche(data.statut)}
            labels={STATUT_COMMANDE_AFFICHE_LABELS}
          />
          <StatutBadge
            statut={deriveStatutPaiementAffiche(data)}
            labels={STATUT_PAIEMENT_AFFICHE_LABELS}
          />
          <a
            href={construireLienWhatsapp("", messagePartage)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses("secondary", "px-3!")}
            title="Partager sur WhatsApp"
          >
            <MessageCircle className="h-4 w-4" />
          </a>
        </div>
      </div>

      <div className="rounded-2xl border border-marine/12 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          {prochaineEtape && (
            <Button
              type="button"
              onClick={() => transition.mutate("etape_suivante")}
              disabled={transition.isPending}
            >
              Marquer{" "}
              {STATUT_COMMANDE_AFFICHE_LABELS[
                deriveStatutCommandeAffiche(prochaineEtape)
              ].label.toLowerCase()}
            </Button>
          )}
          {peutMarquerPaye && (
            <Button
              type="button"
              variant="secondary"
              disabled={transition.isPending}
              onClick={() => {
                if (
                  window.confirm("Marquer le paiement en espèces comme perçu ?")
                )
                  transition.mutate("marquer_paye");
              }}
            >
              Marquer payé
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            disabled={verifierPaiement.isPending}
            onClick={() => verifierPaiement.mutate()}
          >
            Vérifier le paiement
          </Button>
          <ImprimerTicketButton commande={ticket} />
          {peutAnnuler && (
            <Button
              type="button"
              variant="ghost"
              disabled={transition.isPending}
              onClick={() => {
                if (window.confirm("Annuler cette commande ?"))
                  transition.mutate("annuler");
              }}
            >
              Annuler
            </Button>
          )}
          {peutRembourser && (
            <Button
              type="button"
              variant="ghost"
              disabled={transition.isPending}
              onClick={() => {
                if (
                  window.confirm(
                    "Marquer cette commande comme remboursée ? Le virement réel doit être effectué séparément via Codees.",
                  )
                )
                  transition.mutate("rembourser");
              }}
            >
              Marquer remboursée
            </Button>
          )}
        </div>
        {(prochaineEtape ||
          peutMarquerPaye ||
          peutAnnuler ||
          peutRembourser) && (
          <textarea
            className={`mt-3 ${inputClasses}`}
            placeholder="Commentaire (facultatif)"
            rows={2}
            value={commentaire}
            onChange={(e) => setCommentaire(e.target.value)}
          />
        )}
        {transition.isError && (
          <p className="mt-2 font-body text-sm text-alerte">
            {isAxiosError(transition.error) &&
            transition.error.response?.data?.error
              ? String(transition.error.response.data.error)
              : "Action impossible."}
          </p>
        )}
        {verifierPaiement.isError && (
          <p className="mt-2 font-body text-sm text-alerte">
            {isAxiosError(verifierPaiement.error) &&
            verifierPaiement.error.response?.data?.error
              ? String(verifierPaiement.error.response.data.error)
              : "Vérification impossible."}
          </p>
        )}
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-2xl border border-marine/12 bg-white p-4 shadow-sm">
          <h2 className="font-body text-sm font-semibold text-marine">
            Client
          </h2>
          {data.client ? (
            <dl className="mt-2 grid grid-cols-2 gap-y-1 font-body text-sm">
              <dt className="text-ardoise">Nom</dt>
              <dd className="text-right text-encre">{data.client.nom}</dd>
              <dt className="text-ardoise">Téléphone</dt>
              <dd className="text-right text-encre">{data.client.telephone}</dd>
              <dt className="text-ardoise">Email</dt>
              <dd className="text-right text-encre">{data.client.email}</dd>
            </dl>
          ) : (
            <p className="mt-2 font-body text-sm text-ardoise">
              Client introuvable.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-marine/12 bg-white p-4 shadow-sm">
          <h2 className="font-body text-sm font-semibold text-marine">
            Logistique
          </h2>
          <dl className="mt-2 grid grid-cols-2 gap-y-1 font-body text-sm">
            <dt className="text-ardoise">Délai</dt>
            <dd className="text-right text-encre">
              {DELAI_LABELS[data.delai]?.label ?? data.delai}
            </dd>
            <dt className="text-ardoise">Collecte</dt>
            <dd className="text-right text-encre">
              {formatZoneAdresse(data.adresseCollecte)}
              {data.creneauCollecte && (
                <div className="text-xs text-ardoise">
                  {new Date(data.creneauCollecte.date).toLocaleDateString(
                    "fr-FR",
                  )}{" "}
                  · {data.creneauCollecte.plageHoraire}
                </div>
              )}
            </dd>
            <dt className="text-ardoise">Livraison</dt>
            <dd className="text-right text-encre">
              {formatZoneAdresse(data.adresseLivraison)}
              {data.creneauLivraison && (
                <div className="text-xs text-ardoise">
                  {new Date(data.creneauLivraison.date).toLocaleDateString(
                    "fr-FR",
                  )}{" "}
                  · {data.creneauLivraison.plageHoraire}
                </div>
              )}
            </dd>
          </dl>
          {data.notesClient && (
            <p className="mt-2 rounded-lg bg-brume p-2 font-body text-xs text-encre">
              Note : {data.notesClient}
            </p>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-marine/12 bg-white p-4 shadow-sm">
        <h2 className="font-body text-sm font-semibold text-marine">
          Livreurs
        </h2>
        <dl className="mt-2 grid grid-cols-2 gap-y-2 font-body text-sm">
          <dt className="text-ardoise">Collecte</dt>
          <dd className="flex items-center justify-end gap-2 text-right text-encre">
            {data.livreurCollecte
              ? `${data.livreurCollecte.prenom ?? ""} ${data.livreurCollecte.nom}`
              : "Non assigné"}
            <AssignerLivreurDialog
              orderId={id}
              orderNumero={data.numero}
              type="collecte"
              livreurActuel={data.livreurCollecte}
            />
          </dd>
          <dt className="text-ardoise">Livraison</dt>
          <dd className="flex items-center justify-end gap-2 text-right text-encre">
            {data.livreurLivraison
              ? `${data.livreurLivraison.prenom ?? ""} ${data.livreurLivraison.nom}`
              : "Non assigné"}
            <AssignerLivreurDialog
              orderId={id}
              orderNumero={data.numero}
              type="livraison"
              livreurActuel={data.livreurLivraison}
            />
          </dd>
        </dl>
      </div>

      <div className="rounded-2xl border border-marine/12 bg-white p-4 shadow-sm">
        <h2 className="font-body text-sm font-semibold text-marine">
          Articles
        </h2>
        <table className="mt-2 w-full font-body text-sm">
          <tbody>
            {data.articles.map((a, i) => (
              <tr key={i} className="border-b border-ardoise/5 last:border-0">
                <td className="py-1.5 text-encre">
                  {a.nom} × {a.quantite}
                </td>
                <td className="py-1.5 text-right font-mono">
                  {formatFCFA(a.prixUnitaire * a.quantite)}
                </td>
              </tr>
            ))}
            {data.articlesPersonnalises.map((a, i) => (
              <tr
                key={`p-${i}`}
                className="border-b border-ardoise/5 last:border-0"
              >
                <td className="py-1.5 text-encre">
                  {a.nom} × {a.quantiteEstimee}{" "}
                  <span className="text-xs text-ardoise">
                    (hors catalogue, {a.statut})
                  </span>
                </td>
                <td className="py-1.5 text-right font-mono">
                  {a.prixPropose != null ? formatFCFA(a.prixPropose) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="mt-3 grid grid-cols-2 gap-y-1 border-t border-ardoise/10 pt-3 font-body text-sm">
          <dt className="text-ardoise">Sous-total</dt>
          <dd className="text-right font-mono">{formatFCFA(data.sousTotal)}</dd>
          <dt className="text-ardoise">Livraison</dt>
          <dd className="text-right font-mono">
            {formatFCFA(data.fraisLivraison)}
          </dd>
          <dt className="text-ardoise">Majoration délai</dt>
          <dd className="text-right font-mono">
            {formatFCFA(data.majorationDelai)}
          </dd>
          <dt className="font-bold text-marine">Total</dt>
          <dd className="text-right font-mono font-bold text-marine">
            {formatFCFA(data.total)}
          </dd>
        </dl>
      </div>

      <VersementsCard
        orderId={id}
        statut={data.statut}
        total={data.total}
        versements={data.versements ?? []}
        paiement={data.paiement}
      />

      {/* Tentatives de paiement en ligne (Codees). Le cas espèces n'y est rappelé que s'il n'y a pas
          de versements : sinon le bloc Versements ci-dessus fait foi. */}
      {(data.paiements.length > 0 || !data.versements?.length) && (
        <div className="rounded-2xl border border-marine/12 bg-white p-4 shadow-sm">
          <h2 className="font-body text-sm font-semibold text-marine">
            Paiements en ligne
          </h2>
          {data.paiements.length === 0 ? (
            data.paiement?.methode === "espece" ? (
              <div className="mt-2 flex items-center justify-between font-body text-sm">
                <span className="text-encre">
                  {MOYEN_PAIEMENT_LABELS.espece}
                  <span className="ml-2 text-xs text-ardoise">
                    {STATUT_PAIEMENT_LABELS[data.paiement.statut ?? ""] ??
                      data.paiement.statut}
                  </span>
                </span>
                <span className="font-mono">
                  {formatFCFA(data.paiement.montant ?? 0)}
                </span>
              </div>
            ) : (
              <p className="mt-2 font-body text-sm text-ardoise">
                Aucune tentative de paiement.
              </p>
            )
          ) : (
            <table className="mt-2 w-full font-body text-sm">
              <tbody>
                {data.paiements.map((p) => (
                  <tr
                    key={p.id}
                    className="border-b border-ardoise/5 last:border-0"
                  >
                    <td className="py-1.5 text-encre">
                      {MOYEN_PAIEMENT_LABELS[p.methode] ?? p.methode}
                    </td>
                    <td className="py-1.5 text-ardoise">
                      {STATUT_PAIEMENT_LABELS[p.statut] ?? p.statut}
                    </td>
                    <td className="py-1.5 text-right font-mono">
                      {formatFCFA(p.montant)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-marine/12 bg-white p-4 shadow-sm">
        <h2 className="font-body text-sm font-semibold text-marine">
          Historique
        </h2>
        <ul className="mt-2 flex flex-col gap-1.5 font-body text-sm">
          {data.statusHistory
            .slice()
            .reverse()
            .map((h, i) => (
              <li
                key={i}
                className="flex items-center justify-between border-b border-ardoise/5 pb-1.5 last:border-0"
              >
                <span className="text-encre">
                  {STATUT_LABELS[h.statut]?.label ?? h.statut}
                  {h.commentaire && (
                    <span className="text-xs text-ardoise">
                      {" "}
                      — {h.commentaire}
                    </span>
                  )}
                </span>
                <span className="text-xs text-ardoise">
                  {new Date(h.date).toLocaleString("fr-FR")}
                </span>
              </li>
            ))}
        </ul>
      </div>
    </div>
  );
}
