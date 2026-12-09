import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { requireAdmin } from "@/lib/apiAuth";
import { logAudit } from "@/services/audit";
import { supprimerVersement } from "@/services/versements";
import { TransitionInvalideError } from "@/services/orderTransitions";
import Order from "@/models/Order";

/** Supprime un versement saisi par erreur (tracé dans le journal d'audit). */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; versementId: string }> }
) {
  const { user, reponse } = await requireAdmin();
  if (reponse) return reponse;

  await dbConnect();
  const { id, versementId } = await params;
  const order = await Order.findById(id);
  if (!order) return NextResponse.json({ error: "Commande introuvable." }, { status: 404 });

  let supprime;
  try {
    supprime = await supprimerVersement(order, versementId);
  } catch (err) {
    if (err instanceof TransitionInvalideError) return NextResponse.json({ error: err.message }, { status: 409 });
    throw err;
  }

  await logAudit({
    request,
    utilisateurId: user!.id,
    action: "suppression_versement",
    cibleType: "Order",
    cibleId: id,
    ancienneValeur: { versementId, montant: supprime.montant },
    nouvelleValeur: { paiementStatut: order.paiement?.statut ?? null },
  });

  return NextResponse.json({ ok: true });
}
