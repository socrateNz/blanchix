/**
 * Thèmes festifs du site client : chaque fête a une période d'activation (dates de Douala),
 * calculée pour n'importe quelle année — rien à reconfigurer d'une année sur l'autre.
 *
 * Fêtes à date lunaire (Ramadan, Tabaski) volontairement absentes : leur date dépend de
 * l'observation de la lune et ne peut pas être calculée de façon fiable à l'avance.
 */

export type FeteId = "noel" | "nouvel-an" | "saint-valentin" | "paques" | "fete-travail" | "fete-nationale";

export interface Fete {
  id: FeteId;
  nom: string;
  /** Message du bandeau ; `annee` = année de début de la période. */
  message: (annee: number) => string;
  /** Particules qui tombent (glyphes) et leurs couleurs. */
  particules: string[];
  couleurs: string[];
  /** Fond du bandeau (valeur CSS `background`). */
  degrade: string;
  /** Période inclusive, sous forme AAAAMMJJ. */
  periode: (annee: number) => [number, number];
}

const cle = (a: number, m: number, j: number) => a * 10000 + m * 100 + j;

/** Dimanche de Pâques (calendrier grégorien, algorithme de Meeus/Jones/Butcher). */
export function dimanchePaques(annee: number): Date {
  const a = annee % 19;
  const b = Math.floor(annee / 100);
  const c = annee % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mois = Math.floor((h + l - 7 * m + 114) / 31);
  const jour = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(annee, mois - 1, jour));
}

function decaler(date: Date, jours: number): number {
  const d = new Date(date.getTime() + jours * 86_400_000);
  return cle(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

// Ordre = priorité en cas de chevauchement.
export const FETES: Fete[] = [
  {
    id: "noel",
    nom: "Noël",
    message: () => "Joyeux Noël ! Du linge impeccable pour les fêtes, collecté et livré chez vous.",
    particules: ["❄", "❅", "❆", "✦"],
    couleurs: ["#0082e6", "#7cc4ff", "#c8102e", "#1a7f4b"],
    degrade: "linear-gradient(90deg, #a10d25, #c8102e 45%, #1a7f4b)",
    periode: (a) => [cle(a, 12, 1), cle(a, 12, 26)],
  },
  {
    id: "nouvel-an",
    nom: "Nouvel An",
    message: (a) => `Bonne année ${a + 1} ! Commencez l'année avec du linge tout propre.`,
    particules: ["✦", "★", "●", "■"],
    couleurs: ["#d4a017", "#0082e6", "#e5484d", "#1fa97a"],
    degrade: "linear-gradient(90deg, #002878, #3b2a7a 50%, #b8860b)",
    periode: (a) => [cle(a, 12, 27), cle(a + 1, 1, 5)],
  },
  {
    id: "saint-valentin",
    nom: "Saint-Valentin",
    message: () => "Joyeuse Saint-Valentin ! Votre plus belle tenue, fraîche et repassée.",
    particules: ["♥", "❤"],
    couleurs: ["#e5484d", "#ff7a9a", "#c2185b"],
    degrade: "linear-gradient(90deg, #c2185b, #e5484d)",
    periode: (a) => [cle(a, 2, 10), cle(a, 2, 14)],
  },
  {
    id: "paques",
    nom: "Pâques",
    message: () => "Joyeuses Pâques ! Profitez du week-end, on s'occupe du linge.",
    particules: ["✿", "❀", "●"],
    couleurs: ["#f4a6c0", "#ffd166", "#8fd694", "#7cc4ff"],
    degrade: "linear-gradient(90deg, #2e8b57, #6cc070)",
    // Du Vendredi saint au lundi de Pâques.
    periode: (a) => {
      const p = dimanchePaques(a);
      return [decaler(p, -2), decaler(p, 1)];
    },
  },
  {
    id: "fete-travail",
    nom: "Fête du Travail",
    message: () => "Bonne fête du Travail ! Reposez-vous, Blanchix travaille pour vous.",
    particules: ["✦", "●"],
    couleurs: ["#e5484d", "#0050c3"],
    degrade: "linear-gradient(90deg, #b71c1c, #e5484d)",
    periode: (a) => [cle(a, 4, 30), cle(a, 5, 1)],
  },
  {
    id: "fete-nationale",
    nom: "Fête nationale",
    message: () => "Bonne fête de l'Unité ! Joyeux 20 mai à tout le Cameroun.",
    particules: ["★", "■", "●"],
    couleurs: ["#007a5e", "#ce1126", "#fcd116"],
    // Fond vert lisible + liseré aux couleurs du drapeau (texte blanc illisible sur le jaune).
    degrade:
      "linear-gradient(90deg, #007a5e 0 33.3%, #ce1126 33.3% 66.6%, #fcd116 66.6%) bottom / 100% 4px no-repeat, #00684f",
    periode: (a) => [cle(a, 5, 17), cle(a, 5, 20)],
  },
];

/** Date du jour à Douala, sous forme AAAAMMJJ. */
export function cleDouala(date: Date): number {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Douala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const v = (t: string) => Number(p.find((x) => x.type === t)?.value);
  return cle(v("year"), v("month"), v("day"));
}

/** Fête en cours à cette date (et année de début de sa période), ou null. */
export function feteActive(date: Date = new Date()): { fete: Fete; annee: number } | null {
  const aujourdhui = cleDouala(date);
  const annee = Math.floor(aujourdhui / 10000);
  for (const fete of FETES) {
    // Année précédente aussi : une période peut chevaucher le 1er janvier (Nouvel An).
    for (const a of [annee, annee - 1]) {
      const [debut, fin] = fete.periode(a);
      if (aujourdhui >= debut && aujourdhui <= fin) return { fete, annee: a };
    }
  }
  return null;
}
