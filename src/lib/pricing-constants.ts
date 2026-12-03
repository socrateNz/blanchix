/**
 * Constantes tarifaires — valeurs de démarrage à valider avec Blanchix.
 * Le cahier des charges (section 2.4, étape 4) fixe l'ordre des majorations
 * (Standard = tarif de base < Express = majoration modérée < Premium = majoration
 * la plus élevée) mais ne donne pas de montants exacts pour les majorations de délai.
 * Isolées ici pour être faciles à ajuster.
 *
 * Les frais de livraison ne sont plus une constante ici — ils dépendent de la zone de
 * livraison choisie (src/models/DeliveryZone.ts) et de la config "livraison gratuite"
 * (src/services/settings.ts), résolus par l'appelant de computeOrderTotals.
 */

export const DELAIS = ["standard", "express", "premium"] as const;
export type Delai = (typeof DELAIS)[number];

/** Durée affichée et majoration (en %) d'une formule — configurables dans Réglages. */
export interface ConfigDelai {
  duree: string;
  majorationPourcent: number;
}
export type ConfigDelais = Record<Delai, ConfigDelai>;

// Valeurs de départ (et de secours tant que les réglages ne sont pas chargés). La configuration
// réelle est enregistrée dans Settings.delais et modifiable par l'admin (Réglages).
export const DELAIS_PAR_DEFAUT: ConfigDelais = {
  standard: { duree: "5 jours", majorationPourcent: 0 },
  express: { duree: "24 h", majorationPourcent: 20 },
  premium: { duree: "12 h", majorationPourcent: 50 },
};

// Les NOMS des formules restent fixes : ils identifient le délai dans les commandes existantes,
// les reçus et le suivi. Seules la durée et la majoration sont configurables.
export const DELAI_LABELS: Record<Delai, { label: string }> = {
  standard: { label: "Standard" },
  express: { label: "Express" },
  premium: { label: "Premium" },
};
