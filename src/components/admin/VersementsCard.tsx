"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Trash2 } from "lucide-react";
import { api } from "@/lib/axios";
import { formatFCFA } from "@/lib/utils";
import { MOYEN_VERSEMENT_LABELS, soldeCommande, type VersementLike } from "@/lib/paiement";
import Button from "@/components/ui/Button";
import { inputClasses } from "@/components/ui/Field";

export interface VersementAdmin extends VersementLike {
  _id: string;
  moyen: string;
  date: string;
}

const FORMAT_DATE = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Douala",
});

function messageErreur(err: unknown, defaut: string) {
  return isAxiosError(err) && err.response?.data?.error ? String(err.response.data.error) : defaut;
}

/**
 * Paiement en plusieurs fois : liste des versements, payé / reste à payer, et saisie d'un
 * nouveau versement (prérempli avec le reste, pour solder en un clic).
 */
export default function VersementsCard({
  orderId,
  statut,
  total,
  versements,
  paiement,
}: {
  orderId: string;
  statut: string;
  total: number;
  versements: VersementAdmin[];
  paiement: { statut?: string | null } | null | undefined;
}) {
  const queryClient = useQueryClient();
  const { paye, reste } = soldeCommande({ total, versements, paiement });
  const fermee = ["ANNULEE", "REMBOURSEE", "BROUILLON"].includes(statut) || paiement?.statut === "rembourse";
  const peutAjouter = !fermee && reste > 0;

  const [ouvert, setOuvert] = useState(false);
  const [montant, setMontant] = useState("");
  const [moyen, setMoyen] = useState("espece");
  const [note, setNote] = useState("");

  const rafraichir = () => queryClient.invalidateQueries({ queryKey: ["admin-commande", orderId] });

  const ajout = useMutation({
    mutationFn: async () => {
      await api.post(`/admin/orders/${orderId}/versements`, {
        montant: Number(montant),
        moyen,
        note: note.trim() || undefined,
      });
    },
    onSuccess: () => {
      setOuvert(false);
      setNote("");
      rafraichir();
    },
  });

  const suppression = useMutation({
    mutationFn: async (versementId: string) => {
      await api.delete(`/admin/orders/${orderId}/versements/${versementId}`);
    },
    onSuccess: rafraichir,
    onError: (err) => window.alert(messageErreur(err, "Suppression impossible.")),
  });

  function ouvrir() {
    setMontant(String(reste));
    ajout.reset();
    setOuvert(true);
  }

  function valider(e: FormEvent) {
    e.preventDefault();
    ajout.mutate();
  }

  return (
    <div className="rounded-2xl border border-marine/12 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-body text-sm font-semibold text-marine">Versements</h2>
        {peutAjouter && !ouvert && (
          <Button type="button" variant="secondary" className="px-3! py-1.5! text-xs" onClick={ouvrir}>
            Enregistrer un versement
          </Button>
        )}
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-2 font-body">
        <div className="rounded-xl bg-brume p-3">
          <dt className="text-xs text-ardoise">Total</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold text-marine">{formatFCFA(total)}</dd>
        </div>
        <div className="rounded-xl bg-succes/10 p-3">
          <dt className="text-xs text-ardoise">Payé</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold text-succes">{formatFCFA(paye)}</dd>
        </div>
        <div className={`rounded-xl p-3 ${reste > 0 ? "bg-attente/15" : "bg-brume"}`}>
          <dt className="text-xs text-ardoise">Reste à payer</dt>
          <dd className={`mt-0.5 font-mono text-sm font-semibold ${reste > 0 ? "text-attente" : "text-marine"}`}>
            {formatFCFA(reste)}
          </dd>
        </div>
      </dl>

      {versements.length > 0 && (
        <ul className="mt-3 flex flex-col font-body text-sm">
          {versements.map((v) => (
            <li key={v._id} className="flex items-center gap-3 border-b border-ardoise/5 py-2 last:border-0">
              <div className="min-w-0 flex-1">
                <span className="text-encre">{MOYEN_VERSEMENT_LABELS[v.moyen] ?? v.moyen}</span>
                <span className="ml-2 text-xs text-ardoise">{FORMAT_DATE.format(new Date(v.date))}</span>
                {v.note && <p className="truncate text-xs text-ardoise">{v.note}</p>}
              </div>
              <span className="font-mono text-encre">{formatFCFA(v.montant)}</span>
              {!fermee && (
                <button
                  type="button"
                  title="Supprimer ce versement"
                  aria-label={`Supprimer le versement de ${formatFCFA(v.montant)}`}
                  disabled={suppression.isPending}
                  onClick={() => {
                    if (window.confirm(`Supprimer le versement de ${formatFCFA(v.montant)} ?`)) suppression.mutate(v._id);
                  }}
                  className="rounded-lg p-1.5 text-ardoise/60 hover:bg-alerte/10 hover:text-alerte"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {versements.length === 0 && paye === 0 && (
        <p className="mt-3 font-body text-xs text-ardoise">
          Aucun versement. Pour un paiement en plusieurs fois, enregistrez chaque somme reçue ici.
        </p>
      )}

      {ouvert && (
        <form onSubmit={valider} className="mt-4 flex flex-col gap-3 rounded-xl bg-brume p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="font-body text-xs font-semibold text-marine">Montant reçu (FCFA)</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={reste}
                step={1}
                required
                value={montant}
                onChange={(e) => setMontant(e.target.value)}
                className={`mt-1 ${inputClasses} bg-white`}
              />
              <span className="mt-1 block font-body text-[11px] text-ardoise">Reste à payer : {formatFCFA(reste)}</span>
            </label>
            <label className="block">
              <span className="font-body text-xs font-semibold text-marine">Moyen</span>
              <select value={moyen} onChange={(e) => setMoyen(e.target.value)} className={`mt-1 ${inputClasses} bg-white`}>
                {Object.entries(MOYEN_VERSEMENT_LABELS).map(([valeur, label]) => (
                  <option key={valeur} value={valeur}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="font-body text-xs font-semibold text-marine">Note (facultatif)</span>
            <input
              type="text"
              maxLength={200}
              placeholder="Ex. Acompte versé au coursier à la collecte"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={`mt-1 ${inputClasses} bg-white`}
            />
          </label>
          {ajout.isError && (
            <p className="font-body text-xs text-alerte">{messageErreur(ajout.error, "Enregistrement impossible.")}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" className="px-4! py-2!" onClick={() => setOuvert(false)}>
              Annuler
            </Button>
            <Button type="submit" className="px-4! py-2!" disabled={ajout.isPending}>
              Enregistrer
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
