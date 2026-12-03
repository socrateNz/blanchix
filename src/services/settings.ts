import Settings from "@/models/Settings";
import { DELAIS, DELAIS_PAR_DEFAUT, type ConfigDelai, type ConfigDelais, type Delai } from "@/lib/pricing-constants";

/**
 * Accès unique à la configuration globale (commande minimale, livraison gratuite) — garantit
 * toujours un document via upsert sur l'_id fixe "global", jamais de lecture d'un document
 * inexistant ni de doublon sous accès concurrents.
 */
/** Configuration des délais, complétée par les valeurs par défaut pour tout champ absent. */
export function configDelais(settings: { delais?: unknown }): ConfigDelais {
  const enregistre = (settings.delais ?? {}) as Partial<Record<Delai, Partial<ConfigDelai>>>;
  return Object.fromEntries(
    DELAIS.map((d) => [
      d,
      {
        duree: enregistre[d]?.duree || DELAIS_PAR_DEFAUT[d].duree,
        majorationPourcent: enregistre[d]?.majorationPourcent ?? DELAIS_PAR_DEFAUT[d].majorationPourcent,
      },
    ])
  ) as ConfigDelais;
}

/** Prix réellement appliqué à un article du catalogue, compte tenu du réglage « prix unique ». */
export function prixEffectif(
  prixCatalogue: number,
  settings: { prixUniqueActif?: boolean | null; prixUnique?: number | null }
): number {
  return settings.prixUniqueActif ? (settings.prixUnique ?? 0) : prixCatalogue;
}

export async function getSettings() {
  return Settings.findByIdAndUpdate(
    "global",
    {},
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}
