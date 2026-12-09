import mongoose from "mongoose";
import type { OrderDocument } from "@/models/Order";
import { soldeCommande } from "@/lib/paiement";
import { formatFCFA } from "@/lib/utils";
import { TransitionInvalideError } from "@/services/orderTransitions";

type OrderHydrated = mongoose.HydratedDocument<OrderDocument>;

export type MoyenVersement = "espece" | "mobile_money" | "virement" | "autre";

// Commande encore non confirmée : le premier versement la confirme (comme un paiement réussi).
const STATUTS_A_CONFIRMER = ["EN_ATTENTE_PAIEMENT", "PAIEMENT_ECHOUE"];
const STATUTS_FERMES = ["ANNULEE", "REMBOURSEE", "BROUILLON"];

/**
 * Recalcule order.paiement.statut à partir des versements : soldé → "reussi", acompte →
 * "partiel", plus aucun versement → retour à l'état d'attente.
 */
function synchroniserStatutPaiement(order: OrderHydrated) {
  const { reste } = soldeCommande(order);
  if (!order.paiement) return;
  if (order.versements.length === 0) {
    order.paiement.statut = order.paiement.methode === "espece" ? "a_percevoir" : "en_attente";
  } else {
    order.paiement.statut = reste === 0 ? "reussi" : "partiel";
  }
  order.paiement.dateMaj = new Date();
}

/** Enregistre un versement. Renvoie true si la commande vient d'être confirmée par ce versement. */
export async function ajouterVersement(
  order: OrderHydrated,
  donnees: { montant: number; moyen: MoyenVersement; note?: string },
  userId: string
): Promise<{ confirmee: boolean }> {
  if (STATUTS_FERMES.includes(order.statut) || order.paiement?.statut === "rembourse") {
    throw new TransitionInvalideError("Impossible d'enregistrer un versement sur une commande annulée ou remboursée.");
  }
  const { reste } = soldeCommande(order);
  if (reste === 0) {
    throw new TransitionInvalideError("Cette commande est déjà entièrement payée.");
  }
  if (donnees.montant > reste) {
    throw new TransitionInvalideError(`Le versement dépasse le reste à payer (${formatFCFA(reste)}).`);
  }

  order.versements.push({
    montant: donnees.montant,
    moyen: donnees.moyen,
    note: donnees.note,
    date: new Date(),
    enregistrePar: new mongoose.Types.ObjectId(userId),
  });
  // Pour que le reçu indique un moyen de paiement même si aucun n'avait été choisi.
  if (order.paiement && !order.paiement.methode && (donnees.moyen === "espece" || donnees.moyen === "mobile_money")) {
    order.paiement.methode = donnees.moyen;
  }
  synchroniserStatutPaiement(order);

  let confirmee = false;
  if (STATUTS_A_CONFIRMER.includes(order.statut)) {
    const maintenant = new Date();
    order.statut = "COLLECTE_PLANIFIEE";
    order.statusHistory.push({
      statut: "COLLECTE_PLANIFIEE",
      date: maintenant,
      user: new mongoose.Types.ObjectId(userId),
      commentaire: `Confirmée par un versement de ${formatFCFA(donnees.montant)}`,
    });
    confirmee = true;
  }

  await order.save();
  return { confirmee };
}

/** Supprime un versement saisi par erreur. */
export async function supprimerVersement(order: OrderHydrated, versementId: string): Promise<{ montant: number }> {
  const versement = order.versements.id(versementId);
  if (!versement) throw new TransitionInvalideError("Versement introuvable.");
  if (order.paiement?.statut === "rembourse") {
    throw new TransitionInvalideError("Impossible de modifier les versements d'une commande remboursée.");
  }
  const montant = versement.montant;
  versement.deleteOne();
  synchroniserStatutPaiement(order);
  await order.save();
  return { montant };
}
