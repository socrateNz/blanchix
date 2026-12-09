import { MOYEN_VERSEMENT_LABELS, soldeCommande, type VersementLike } from "@/lib/paiement";

/**
 * Ticket de caisse 80 mm (Xprinter XP-A160M et compatibles ESC/POS).
 *
 * Un seul modèle de contenu, deux rendus :
 *  - escpos.ts  → octets ESC/POS envoyés en USB direct (WebUSB) ;
 *  - html.ts    → page 80 mm imprimée par le navigateur (pilote Windows/Android).
 * Ainsi le ticket est identique quel que soit le chemin d'impression utilisé.
 */

export type LigneTicket =
  | { type: "titre"; texte: string }
  | { type: "centre"; texte: string; gras?: boolean }
  | { type: "texte"; texte: string; gras?: boolean }
  | { type: "colonnes"; gauche: string; droite: string; gras?: boolean }
  | { type: "separateur" }
  | { type: "vide" };

export interface CommandeTicket {
  numero: string;
  createdAt: string;
  client: { nom: string; telephone: string } | null;
  articles: { nom: string; prixUnitaire: number; quantite: number }[];
  articlesPersonnalises: { nom: string; quantiteEstimee: number; prixPropose: number | null }[];
  delaiLabel: string;
  collecte: string;
  livraison: string;
  instructionsCollecte?: string;
  instructionsLivraison?: string;
  notesClient?: string;
  sousTotal: number;
  fraisLivraison: number;
  majorationDelai: number;
  reduction: number;
  total: number;
  paiementLabel: string;
  moyenPaiementLabel?: string;
  versements?: VersementLike[];
  paiementStatut?: string | null;
}

// Montants sans l'espace fine insécable de toLocaleString("fr-FR"), que l'imprimante ne
// connaît pas (même souci que pour le reçu PDF).
export function montant(valeur: number): string {
  return `${Math.round(valeur).toLocaleString("fr-FR").replace(/[  ]/g, " ")} FCFA`;
}

const FORMAT_DATE = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Douala",
});

const FORMAT_DATE_COURTE = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
  timeZone: "Africa/Douala",
});

export function construireTicket(c: CommandeTicket): LigneTicket[] {
  const l: LigneTicket[] = [
    { type: "titre", texte: "BLANCHIX" },
    { type: "centre", texte: "Blanchisserie à domicile - Douala" },
    { type: "centre", texte: "blanchix.cm" },
    { type: "separateur" },
    { type: "colonnes", gauche: "Commande", droite: c.numero, gras: true },
    { type: "colonnes", gauche: "Date", droite: FORMAT_DATE.format(new Date(c.createdAt)) },
  ];
  if (c.client) {
    l.push({ type: "colonnes", gauche: "Client", droite: c.client.nom });
    l.push({ type: "colonnes", gauche: "Téléphone", droite: c.client.telephone });
  }
  l.push({ type: "colonnes", gauche: "Délai", droite: c.delaiLabel, gras: true });
  l.push({ type: "separateur" });

  l.push({ type: "texte", texte: `Collecte : ${c.collecte}` });
  if (c.instructionsCollecte) l.push({ type: "texte", texte: `  ${c.instructionsCollecte}` });
  l.push({ type: "texte", texte: `Livraison : ${c.livraison}` });
  if (c.instructionsLivraison) l.push({ type: "texte", texte: `  ${c.instructionsLivraison}` });
  if (c.notesClient) l.push({ type: "texte", texte: `Note : ${c.notesClient}` });
  l.push({ type: "separateur" });

  let pieces = 0;
  for (const a of c.articles) {
    pieces += a.quantite;
    l.push({ type: "colonnes", gauche: `${a.quantite} x ${a.nom}`, droite: montant(a.prixUnitaire * a.quantite) });
  }
  for (const a of c.articlesPersonnalises) {
    pieces += a.quantiteEstimee;
    l.push({
      type: "colonnes",
      gauche: `${a.quantiteEstimee} x ${a.nom} (hors cat.)`,
      droite: a.prixPropose != null ? montant(a.prixPropose) : "à confirmer",
    });
  }
  l.push({ type: "texte", texte: `${pieces} pièce${pieces > 1 ? "s" : ""}` });
  l.push({ type: "separateur" });

  l.push({ type: "colonnes", gauche: "Sous-total", droite: montant(c.sousTotal) });
  l.push({ type: "colonnes", gauche: "Livraison", droite: c.fraisLivraison ? montant(c.fraisLivraison) : "Offerte" });
  if (c.majorationDelai) l.push({ type: "colonnes", gauche: "Majoration délai", droite: montant(c.majorationDelai) });
  if (c.reduction) l.push({ type: "colonnes", gauche: "Réduction", droite: `-${montant(c.reduction)}` });
  l.push({ type: "colonnes", gauche: "TOTAL", droite: montant(c.total), gras: true });
  l.push({ type: "vide" });
  if (c.moyenPaiementLabel) l.push({ type: "colonnes", gauche: "Paiement", droite: c.moyenPaiementLabel });
  l.push({ type: "colonnes", gauche: "Statut", droite: c.paiementLabel, gras: true });

  // Paiement en plusieurs fois : détail des versements et reste à payer.
  const versements = c.versements ?? [];
  if (versements.length) {
    l.push({ type: "separateur" });
    l.push({ type: "texte", texte: "Versements", gras: true });
    for (const v of versements) {
      const date = v.date ? FORMAT_DATE_COURTE.format(new Date(v.date)) : "";
      l.push({
        type: "colonnes",
        gauche: `${date} ${MOYEN_VERSEMENT_LABELS[v.moyen ?? ""] ?? v.moyen ?? ""}`.trim(),
        droite: montant(v.montant),
      });
    }
  }
  if (versements.length || c.paiementStatut === "reussi") {
    const { paye, reste } = soldeCommande({ total: c.total, versements, paiement: { statut: c.paiementStatut } });
    l.push({ type: "colonnes", gauche: "Total payé", droite: montant(paye) });
    l.push({ type: "colonnes", gauche: "RESTE À PAYER", droite: montant(reste), gras: true });
  }
  l.push({ type: "separateur" });
  l.push({ type: "centre", texte: "Merci de votre confiance !" });
  l.push({ type: "centre", texte: "Suivez votre commande sur blanchix.cm" });
  return l;
}
