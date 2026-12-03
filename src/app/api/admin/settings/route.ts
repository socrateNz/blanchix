import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbConnect } from "@/lib/mongodb";
import { requireAdmin } from "@/lib/apiAuth";
import { logAudit } from "@/services/audit";
import { configDelais, getSettings } from "@/services/settings";

export async function GET() {
  const { reponse } = await requireAdmin();
  if (reponse) return reponse;

  await dbConnect();
  const settings = await getSettings();

  return NextResponse.json({
    commandeMinimale: settings.commandeMinimale,
    livraisonGratuiteActive: settings.livraisonGratuiteActive,
    livraisonGratuiteSeuil: settings.livraisonGratuiteSeuil,
    prixUniqueActif: settings.prixUniqueActif,
    prixUnique: settings.prixUnique,
    delais: configDelais(settings),
  });
}

const configDelaiSchema = z.object({
  duree: z.string().trim().min(1, "La durée est requise.").max(30),
  majorationPourcent: z.number().int().min(0).max(500),
});

const updateSchema = z.object({
  commandeMinimale: z.number().min(0).optional(),
  livraisonGratuiteActive: z.boolean().optional(),
  livraisonGratuiteSeuil: z.number().min(0).optional(),
  prixUniqueActif: z.boolean().optional(),
  prixUnique: z.number().int().min(0).optional(),
  delais: z
    .object({ standard: configDelaiSchema, express: configDelaiSchema, premium: configDelaiSchema })
    .optional(),
});

export async function PATCH(request: NextRequest) {
  const { user, reponse } = await requireAdmin();
  if (reponse) return reponse;

  const parsed = updateSchema.safeParse(await request.json());
  if (!parsed.success) {
    // Premier message lisible (affiché tel quel dans la page Réglages) plutôt que l'objet brut.
    const probleme = parsed.error.issues[0];
    return NextResponse.json({ error: probleme?.message ?? "Valeurs invalides." }, { status: 400 });
  }

  await dbConnect();
  const settings = await getSettings();
  const ancienneValeur = {
    commandeMinimale: settings.commandeMinimale,
    livraisonGratuiteActive: settings.livraisonGratuiteActive,
    livraisonGratuiteSeuil: settings.livraisonGratuiteSeuil,
    prixUniqueActif: settings.prixUniqueActif,
    prixUnique: settings.prixUnique,
    delais: configDelais(settings),
  };

  Object.assign(settings, parsed.data);
  // Garde-fou : un prix unique à 0 rendrait tout le catalogue gratuit.
  if (settings.prixUniqueActif && !(settings.prixUnique > 0)) {
    return NextResponse.json(
      { error: "Le prix unique doit être supérieur à 0 FCFA pour être activé." },
      { status: 400 }
    );
  }
  await settings.save();

  // Pas de cibleId : Settings est un singleton (_id "global", pas un ObjectId) — AuditLog.cible.id
  // attend un ObjectId, et il n'y a de toute façon rien à désambiguïser ici.
  await logAudit({
    request,
    utilisateurId: user!.id,
    action: "modification_reglages",
    cibleType: "Settings",
    ancienneValeur,
    nouvelleValeur: parsed.data,
  });

  return NextResponse.json({ ok: true });
}
