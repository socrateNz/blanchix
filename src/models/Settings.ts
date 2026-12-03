import mongoose, { Schema, type InferSchemaType } from "mongoose";

// Singleton via un _id fixe — voir src/services/settings.ts pour l'accès (jamais directement,
// pour garantir qu'un seul document existe même sous accès concurrents).
const SettingsSchema = new Schema(
  {
    _id: { type: String, default: "global" },
    commandeMinimale: { type: Number, default: 0 },
    livraisonGratuiteActive: { type: Boolean, default: false },
    livraisonGratuiteSeuil: { type: Number, default: 0 },
    // Prix unique : quand actif, TOUS les articles du catalogue sont vendus à prixUnique, sans
    // toucher aux prix individuels enregistrés (qui reviennent dès la désactivation).
    prixUniqueActif: { type: Boolean, default: false },
    prixUnique: { type: Number, default: 0, min: 0 },
    // Délais de traitement : durée affichée au client et majoration en % du sous-total.
    delais: {
      standard: {
        duree: { type: String, default: "5 jours", trim: true },
        majorationPourcent: { type: Number, default: 0, min: 0 },
      },
      express: {
        duree: { type: String, default: "24 h", trim: true },
        majorationPourcent: { type: Number, default: 20, min: 0 },
      },
      premium: {
        duree: { type: String, default: "12 h", trim: true },
        majorationPourcent: { type: Number, default: 50, min: 0 },
      },
    },
  },
  { timestamps: true }
);

export type SettingsDocument = InferSchemaType<typeof SettingsSchema>;

export default mongoose.models.Settings ?? mongoose.model("Settings", SettingsSchema);
