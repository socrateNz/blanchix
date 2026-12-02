import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import CatalogItem from "@/models/CatalogItem";
import { getSettings, prixEffectif } from "@/services/settings";

export async function GET() {
  await dbConnect();

  const [items, settings] = await Promise.all([
    CatalogItem.find({ actif: true }).select("nom prixUnitaire categorie").lean(),
    getSettings(),
  ]);

  // Ordre alphabétique « à la française » : accents et majuscules ignorés, nombres dans l'ordre
  // naturel (« Costume 2 pièces » avant « Costume 10 pièces »).
  items.sort((a, b) => a.nom.localeCompare(b.nom, "fr", { sensitivity: "base", numeric: true }));

  return NextResponse.json(
    items.map((item) => ({
      id: String(item._id),
      nom: item.nom,
      prixUnitaire: prixEffectif(item.prixUnitaire, settings),
      categorie: item.categorie,
    }))
  );
}
