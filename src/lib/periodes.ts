/**
 * Périodes du tableau de bord admin. Toutes les bornes sont calculées à l'heure de Douala
 * (UTC+1 toute l'année, pas d'heure d'été), indépendamment du fuseau du serveur.
 * `fin` est exclusive. La période précédente sert aux comparaisons (flèches ↑ ↓ des tuiles).
 */

export const PERIODES = [
  { id: "aujourdhui", label: "Aujourd'hui" },
  { id: "hier", label: "Hier" },
  { id: "7j", label: "7 jours" },
  { id: "30j", label: "30 jours" },
  { id: "mois", label: "Ce mois" },
  { id: "mois-dernier", label: "Mois dernier" },
  { id: "annee", label: "Cette année" },
  { id: "perso", label: "Personnalisée" },
] as const;

export type PeriodeId = (typeof PERIODES)[number]["id"];
export const PERIODE_PAR_DEFAUT: PeriodeId = "mois";

export interface Periode {
  id: PeriodeId;
  debut: Date;
  fin: Date;
  debutPrec: Date;
  finPrec: Date;
  /** Regroupement du graphique : par jour jusqu'à ~2 mois, par mois au-delà. */
  granularite: "jour" | "mois";
  /** Ex. « du 1 déc. au 9 déc. 2026 ». */
  libelle: string;
  /** Ex. « mois précédent (même nombre de jours) ». */
  libellePrec: string;
  /** Bornes saisies (AAAA-MM-JJ) pour la période personnalisée. */
  du: string;
  au: string;
}

const DECALAGE_MS = 60 * 60 * 1000;
const JOUR_MS = 24 * 60 * 60 * 1000;

function parties(date: Date) {
  const t = new Date(date.getTime() + DECALAGE_MS);
  return { a: t.getUTCFullYear(), m: t.getUTCMonth(), j: t.getUTCDate() };
}

/** Minuit à Douala du jour donné (mois/jour peuvent déborder : Date.UTC normalise). */
export function minuitDouala(a: number, m: number, j: number) {
  return new Date(Date.UTC(a, m, j) - DECALAGE_MS);
}

export function cleJourDouala(date: Date) {
  const { a, m, j } = parties(date);
  return `${a}-${String(m + 1).padStart(2, "0")}-${String(j).padStart(2, "0")}`;
}

function depuisCle(cle: string | undefined): Date | null {
  const r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cle ?? "");
  if (!r) return null;
  return minuitDouala(Number(r[1]), Number(r[2]) - 1, Number(r[3]));
}

const FORMAT = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Douala" });

export function resoudrePeriode(
  params: { periode?: string; du?: string; au?: string },
  maintenant: Date = new Date()
): Periode {
  const { a, m, j } = parties(maintenant);
  const aujourdhui = minuitDouala(a, m, j);
  const demain = minuitDouala(a, m, j + 1);
  let id = (PERIODES.find((p) => p.id === params.periode)?.id ?? PERIODE_PAR_DEFAUT) as PeriodeId;

  let debut: Date;
  let fin: Date;
  let debutPrec: Date | null = null;
  let finPrec: Date | null = null;
  let libellePrec = "période précédente";

  switch (id) {
    case "aujourdhui":
      [debut, fin] = [aujourdhui, demain];
      libellePrec = "hier";
      break;
    case "hier":
      [debut, fin] = [minuitDouala(a, m, j - 1), aujourdhui];
      libellePrec = "avant-hier";
      break;
    case "7j":
      [debut, fin] = [minuitDouala(a, m, j - 6), demain];
      libellePrec = "7 jours précédents";
      break;
    case "30j":
      [debut, fin] = [minuitDouala(a, m, j - 29), demain];
      libellePrec = "30 jours précédents";
      break;
    case "mois-dernier":
      [debut, fin] = [minuitDouala(a, m - 1, 1), minuitDouala(a, m, 1)];
      [debutPrec, finPrec] = [minuitDouala(a, m - 2, 1), minuitDouala(a, m - 1, 1)];
      libellePrec = "mois d'avant";
      break;
    case "annee":
      [debut, fin] = [minuitDouala(a, 0, 1), demain];
      // Même période de l'année dernière (du 1er janvier au même jour).
      [debutPrec, finPrec] = [minuitDouala(a - 1, 0, 1), minuitDouala(a - 1, m, j + 1)];
      libellePrec = "même période l'an dernier";
      break;
    case "perso": {
      const du = depuisCle(params.du);
      const au = depuisCle(params.au);
      if (du && au && du <= au) {
        [debut, fin] = [du, new Date(au.getTime() + JOUR_MS)];
        break;
      }
      // Dates absentes ou incohérentes : on retombe sur le mois en cours.
      id = PERIODE_PAR_DEFAUT;
    }
    // falls through
    case "mois":
    default:
      [debut, fin] = [minuitDouala(a, m, 1), demain];
      // Même nombre de jours au début du mois précédent.
      [debutPrec, finPrec] = [minuitDouala(a, m - 1, 1), minuitDouala(a, m - 1, j + 1)];
      if (finPrec > debut) finPrec = debut;
      libellePrec = "même période du mois précédent";
  }

  if (!debutPrec || !finPrec) {
    const duree = fin.getTime() - debut.getTime();
    [debutPrec, finPrec] = [new Date(debut.getTime() - duree), debut];
  }

  const dernierJour = new Date(fin.getTime() - JOUR_MS);
  const libelle =
    fin.getTime() - debut.getTime() <= JOUR_MS
      ? FORMAT.format(debut)
      : `du ${FORMAT.format(debut)} au ${FORMAT.format(dernierJour)}`;

  return {
    id,
    debut,
    fin,
    debutPrec,
    finPrec,
    granularite: fin.getTime() - debut.getTime() > 62 * JOUR_MS ? "mois" : "jour",
    libelle,
    libellePrec,
    du: cleJourDouala(debut),
    au: cleJourDouala(dernierJour),
  };
}
