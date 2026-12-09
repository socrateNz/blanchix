"use client";

import { useState } from "react";
import { HandCoins } from "lucide-react";
import { formatFCFA } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import FormulaireVersement from "@/components/admin/FormulaireVersement";

const STATUTS_FERMES = ["ANNULEE", "REMBOURSEE", "BROUILLON"];

/**
 * Encaissement rapide depuis une ligne du tableau des commandes (sans ouvrir la fiche) :
 * enregistre un versement, total ou partiel. Désactivé quand il n'y a plus rien à encaisser.
 */
export default function EncaisserDialog({
  orderId,
  orderNumero,
  statut,
  paiementStatut,
  total,
  paye,
  reste,
}: {
  orderId: string;
  orderNumero: string;
  statut: string;
  paiementStatut: string | null;
  total: number;
  paye: number;
  reste: number;
}) {
  const [ouvert, setOuvert] = useState(false);
  const fermee = STATUTS_FERMES.includes(statut) || paiementStatut === "rembourse";
  const possible = !fermee && reste > 0;
  const titre = possible
    ? `Encaisser (reste ${formatFCFA(reste)})`
    : fermee
      ? "Commande annulée ou remboursée"
      : "Déjà entièrement payée";

  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        disabled={!possible}
        aria-label={`Encaisser la commande ${orderNumero}`}
        title={titre}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-succes outline-none hover:bg-succes/10 focus-visible:ring-2 focus-visible:ring-cyan disabled:cursor-not-allowed disabled:text-ardoise/30 disabled:hover:bg-transparent"
      >
        <HandCoins className="h-4 w-4" />
      </button>

      <Dialog open={ouvert} onOpenChange={setOuvert}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Encaisser · {orderNumero}</DialogTitle>
            <DialogDescription>Enregistrez la somme reçue, en une ou plusieurs fois.</DialogDescription>
          </DialogHeader>

          <dl className="grid grid-cols-3 gap-2 font-body">
            <div className="rounded-xl bg-brume p-3">
              <dt className="text-xs text-ardoise">Total</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-marine">{formatFCFA(total)}</dd>
            </div>
            <div className="rounded-xl bg-succes/10 p-3">
              <dt className="text-xs text-ardoise">Déjà payé</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-succes">{formatFCFA(paye)}</dd>
            </div>
            <div className="rounded-xl bg-attente/15 p-3">
              <dt className="text-xs text-ardoise">Reste</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-attente">{formatFCFA(reste)}</dd>
            </div>
          </dl>

          {/* Remonté à chaque ouverture : le montant repart toujours du reste à jour. */}
          {ouvert && (
            <FormulaireVersement
              orderId={orderId}
              reste={reste}
              onFini={() => setOuvert(false)}
              onAnnuler={() => setOuvert(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
