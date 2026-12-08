import type { LigneTicket } from "./modele";

/**
 * Encodeur ESC/POS minimal pour imprimante thermique 80 mm (police A : 48 colonnes).
 * Jeu de caractères : page de code PC850 (ESC t 2), reconnue par les Xprinter et la quasi-
 * totalité des imprimantes ESC/POS, qui couvre les accents français.
 */

const COLONNES = 48;
const ESC = 0x1b;
const GS = 0x1d;

// Caractères français → octet PC850.
const PC850: Record<string, number> = {
  "Ç": 0x80, "ü": 0x81, "é": 0x82, "â": 0x83, "ä": 0x84, "à": 0x85, "ç": 0x87, "ê": 0x88,
  "ë": 0x89, "è": 0x8a, "ï": 0x8b, "î": 0x8c, "Ä": 0x8e, "É": 0x90, "ô": 0x93, "ö": 0x94,
  "û": 0x96, "ù": 0x97, "Ö": 0x99, "Ü": 0x9a, "×": 0x9e, "«": 0xae, "»": 0xaf, "Â": 0xb6,
  "À": 0xb7, "Ê": 0xd2, "Ë": 0xd3, "È": 0xd4, "Î": 0xd7, "Ï": 0xd8, "Ô": 0xe2, "Û": 0xea,
  "Ù": 0xeb, "°": 0xf8,
};
// Caractères sans équivalent PC850 → texte approchant.
const SUBSTITUTS: Record<string, string> = {
  "œ": "oe", "Œ": "OE", "’": "'", "‘": "'", "“": '"', "”": '"', "–": "-", "—": "-",
  "…": "...", "€": "EUR", " ": " ", " ": " ", " ": " ",
};

function encoderTexte(texte: string): number[] {
  const octets: number[] = [];
  for (const car of texte) {
    const sub = SUBSTITUTS[car];
    if (sub) {
      for (const s of sub) octets.push(s.charCodeAt(0));
      continue;
    }
    const code = car.charCodeAt(0);
    if (code >= 0x20 && code < 0x7f) octets.push(code);
    else if (PC850[car] !== undefined) octets.push(PC850[car]);
    else {
      // Dernier recours : lettre sans accent, sinon "?".
      const base = car.normalize("NFD").replace(/[̀-ͯ]/g, "");
      octets.push(base && base.charCodeAt(0) < 0x7f ? base.charCodeAt(0) : 0x3f);
    }
  }
  return octets;
}

/** Coupe un texte en lignes de `largeur` colonnes au plus, sur les espaces si possible. */
export function couper(texte: string, largeur: number): string[] {
  const lignes: string[] = [];
  let reste = texte.trimEnd();
  while (reste.length > largeur) {
    let coupe = reste.lastIndexOf(" ", largeur);
    if (coupe <= 0) coupe = largeur;
    lignes.push(reste.slice(0, coupe).trimEnd());
    reste = reste.slice(coupe).trimStart();
  }
  lignes.push(reste);
  return lignes;
}

/** Texte à gauche, valeur à droite, sur 48 colonnes ; le texte de gauche passe à la ligne si besoin. */
function colonnes(gauche: string, droite: string): string[] {
  const placeGauche = COLONNES - droite.length - 1;
  if (placeGauche < 8) return [...couper(gauche, COLONNES), droite.padStart(COLONNES)];
  const morceaux = couper(gauche, placeGauche);
  const derniere = morceaux.pop() ?? "";
  return [...morceaux, derniere.padEnd(placeGauche) + " " + droite];
}

export function encoderEscPos(lignes: LigneTicket[]): Uint8Array {
  const o: number[] = [ESC, 0x40, ESC, 0x74, 2]; // init + page de code PC850
  const aligner = (n: 0 | 1 | 2) => o.push(ESC, 0x61, n);
  const gras = (actif: boolean) => o.push(ESC, 0x45, actif ? 1 : 0);
  const ecrire = (texte: string) => o.push(...encoderTexte(texte), 0x0a);

  for (const l of lignes) {
    switch (l.type) {
      case "titre":
        aligner(1);
        o.push(GS, 0x21, 0x11); // double largeur + double hauteur
        gras(true);
        ecrire(l.texte);
        gras(false);
        o.push(GS, 0x21, 0x00);
        aligner(0);
        break;
      case "centre":
        aligner(1);
        gras(!!l.gras);
        for (const t of couper(l.texte, COLONNES)) ecrire(t);
        gras(false);
        aligner(0);
        break;
      case "texte":
        gras(!!l.gras);
        for (const t of couper(l.texte, COLONNES)) ecrire(t);
        gras(false);
        break;
      case "colonnes":
        gras(!!l.gras);
        for (const t of colonnes(l.gauche, l.droite)) ecrire(t);
        gras(false);
        break;
      case "separateur":
        ecrire("-".repeat(COLONNES));
        break;
      case "vide":
        ecrire("");
        break;
    }
  }
  // Avance de 4 lignes puis coupe partielle (ignorée sans massicot).
  o.push(ESC, 0x64, 4, GS, 0x56, 66, 0);
  return new Uint8Array(o);
}
