import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbConnect } from "@/lib/mongodb";
import { requireAdmin } from "@/lib/apiAuth";
import { logAudit } from "@/services/audit";
import { ajouterVersement } from "@/services/versements";
import { TransitionInvalideError } from "@/services/orderTransitions";
import { notifierCommandeConfirmee } from "@/services/notifications";
import Order from "@/models/Order";

const schema = z.object({
  montant: z.number().int("Montant entier en FCFA.").positive("Le montant doit être supérieur à 0."),
  moyen: z.enum(["espece", "mobile_money", "virement", "autre"]),
  note: z.string().trim().max(200).optional(),
});

/** Enregistre un versement (paiement en plusieurs fois). */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user, reponse } = await requireAdmin();
  if (reponse) return reponse;

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Valeurs invalides." }, { status: 400 });
  }

  await dbConnect();
  const { id } = await params;
  const order = await Order.findById(id);
  if (!order) return NextResponse.json({ error: "Commande introuvable." }, { status: 404 });

  const paiementAvant = order.paiement?.statut ?? null;
  let resultat;
  try {
    resultat = await ajouterVersement(order, { ...parsed.data, note: parsed.data.note || undefined }, user!.id);
  } catch (err) {
    if (err instanceof TransitionInvalideError) return NextResponse.json({ error: err.message }, { status: 409 });
    throw err;
  }

  await logAudit({
    request,
    utilisateurId: user!.id,
    action: "ajout_versement",
    cibleType: "Order",
    cibleId: id,
    ancienneValeur: { paiementStatut: paiementAvant },
    nouvelleValeur: { ...parsed.data, paiementStatut: order.paiement?.statut ?? null },
  });

  if (resultat.confirmee) {
    // Même événement qu'un paiement réussi : email de confirmation avec reçu.
    try {
      await notifierCommandeConfirmee(order);
    } catch (err) {
      console.error("Échec de l'envoi de l'email de confirmation :", err);
    }
  }

  return NextResponse.json({ ok: true, paiementStatut: order.paiement?.statut ?? null });
}
