import type { LigneTicket } from "./modele";

/**
 * Rendu HTML du ticket, imprimé par le navigateur (pilote de l'imprimante installé sur
 * l'appareil). Format 80 mm, zone imprimable ~72 mm.
 * Pour supprimer la boîte de dialogue d'impression sur PC : lancer Chrome/Edge avec
 * --kiosk-printing (le ticket part alors directement sur l'imprimante par défaut).
 */

function echapper(texte: string): string {
  return texte.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function ligneHtml(l: LigneTicket): string {
  switch (l.type) {
    case "titre":
      return `<h1>${echapper(l.texte)}</h1>`;
    case "centre":
      return `<p class="c${l.gras ? " b" : ""}">${echapper(l.texte)}</p>`;
    case "texte":
      return `<p${l.gras ? ' class="b"' : ""}>${echapper(l.texte)}</p>`;
    case "colonnes":
      return `<div class="r${l.gras ? " b" : ""}"><span>${echapper(l.gauche)}</span><span>${echapper(l.droite)}</span></div>`;
    case "separateur":
      return "<hr>";
    case "vide":
      return '<p class="v"></p>';
  }
}

export function ticketHtml(lignes: LigneTicket[], titre: string): string {
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${echapper(titre)}</title>
<style>
@page { size: 80mm auto; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { width: 72mm; margin: 0 auto; padding: 2mm 0 6mm; font: 11.5px/1.35 Arial, Helvetica, sans-serif; color: #000; }
h1 { text-align: center; font-size: 22px; letter-spacing: 2px; margin-bottom: 1mm; }
.c { text-align: center; }
.b { font-weight: bold; }
.v { height: 2mm; }
.r { display: flex; justify-content: space-between; gap: 3mm; }
.r span:last-child { text-align: right; white-space: nowrap; }
hr { border: 0; border-top: 1px dashed #000; margin: 1.5mm 0; }
</style></head><body>${lignes.map(ligneHtml).join("")}</body></html>`;
}

/** Imprime le ticket via un iframe caché (pas de nouvel onglet). */
export function imprimerViaNavigateur(lignes: LigneTicket[], titre: string): void {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  iframe.srcdoc = ticketHtml(lignes, titre);
  iframe.onload = () => {
    const fenetre = iframe.contentWindow;
    if (!fenetre) return;
    fenetre.addEventListener("afterprint", () => iframe.remove());
    fenetre.focus();
    fenetre.print();
    // Filet de sécurité si "afterprint" n'est pas émis (certains navigateurs mobiles).
    setTimeout(() => iframe.remove(), 60_000);
  };
  document.body.appendChild(iframe);
}
