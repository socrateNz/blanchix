"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { api } from "@/lib/axios";
import { formatFCFA } from "@/lib/utils";
import { MOYEN_VERSEMENT_LABELS } from "@/lib/paiement";
import Button from "@/components/ui/Button";
import { inputClasses } from "@/components/ui/Field";

/**
 * Saisie d'un versement (encaissement), partagée par la fiche commande (bloc Versements) et
 * le tableau des commandes (bouton Encaisser). Montant prérempli avec le reste à payer.
 */
export default function FormulaireVersement({
  orderId,
  reste,
  onFini,
  onAnnuler,
}: {
  orderId: string;
  reste: number;
  onFini: () => void;
  onAnnuler: () => void;
}) {
  const queryClient = useQueryClient();
  const [montant, setMontant] = useState(String(reste));
  const [moyen, setMoyen] = useState("espece");
  const [note, setNote] = useState("");

  const ajout = useMutation({
    mutationFn: async () => {
      await api.post(`/admin/orders/${orderId}/versements`, {
        montant: Number(montant),
        moyen,
        note: note.trim() || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-commande", orderId] });
      queryClient.invalidateQueries({ queryKey: ["admin-commandes"] });
      onFini();
    },
  });

  function valider(e: FormEvent) {
    e.preventDefault();
    ajout.mutate();
  }

  return (
    <form onSubmit={valider} className="flex flex-col gap-3">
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
            autoFocus
            value={montant}
            onChange={(e) => setMontant(e.target.value)}
            className={`mt-1 ${inputClasses} bg-white`}
          />
          <span className="mt-1 flex flex-wrap items-center gap-x-2 font-body text-[11px] text-ardoise">
            Reste à payer : {formatFCFA(reste)}
            {Number(montant) !== reste && (
              <button type="button" onClick={() => setMontant(String(reste))} className="font-semibold text-bleu hover:underline">
                Tout solder
              </button>
            )}
          </span>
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
        <p className="font-body text-xs text-alerte">
          {isAxiosError(ajout.error) && ajout.error.response?.data?.error
            ? String(ajout.error.response.data.error)
            : "Enregistrement impossible."}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" className="px-4! py-2!" onClick={onAnnuler}>
          Annuler
        </Button>
        <Button type="submit" className="px-4! py-2!" disabled={ajout.isPending}>
          {ajout.isPending ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </div>
    </form>
  );
}
