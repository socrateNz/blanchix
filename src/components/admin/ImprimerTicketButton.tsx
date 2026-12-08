"use client";

import { useCallback, useEffect, useState } from "react";
import { Printer, Usb } from "lucide-react";
import Button from "@/components/ui/Button";
import { construireTicket, type CommandeTicket } from "@/lib/ticket/modele";
import { encoderEscPos } from "@/lib/ticket/escpos";
import { imprimerViaNavigateur } from "@/lib/ticket/html";
import {
  appairerImprimante,
  ecouterBranchements,
  envoyerUsb,
  imprimanteAppairee,
  oublierImprimante,
  webUsbDisponible,
} from "@/lib/ticket/webusb";

type EtatUsb = "inconnu" | "non-supporte" | "non-connectee" | "connectee";

/**
 * Impression du ticket 80 mm, avec choix automatique du chemin :
 *  1. imprimante USB autorisée et branchée (WebUSB) → envoi ESC/POS direct, sans dialogue ;
 *  2. sinon, ou si l'envoi USB échoue (ex. pilote Windows qui garde l'imprimante)
 *     → impression par le navigateur, via le pilote installé.
 */
export default function ImprimerTicketButton({ commande }: { commande: CommandeTicket }) {
  const [etatUsb, setEtatUsb] = useState<EtatUsb>("inconnu");
  const [nomImprimante, setNomImprimante] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState("");

  const rafraichir = useCallback(async () => {
    if (!webUsbDisponible()) return setEtatUsb("non-supporte");
    const appareil = await imprimanteAppairee().catch(() => null);
    setEtatUsb(appareil ? "connectee" : "non-connectee");
    setNomImprimante(appareil?.productName ?? "");
  }, []);

  useEffect(() => {
    Promise.resolve().then(rafraichir);
    return ecouterBranchements(() => void rafraichir());
  }, [rafraichir]);

  async function imprimer() {
    setEnCours(true);
    setMessage("");
    const lignes = construireTicket(commande);
    try {
      if (webUsbDisponible()) {
        const appareil = await imprimanteAppairee().catch(() => null);
        if (appareil) {
          try {
            await envoyerUsb(appareil, encoderEscPos(lignes));
            setMessage("Ticket envoyé à l'imprimante (USB direct).");
            return;
          } catch (err) {
            console.warn("[ticket] USB direct impossible, bascule sur le navigateur :", err);
            setMessage("USB direct indisponible : impression via le navigateur.");
          }
        }
      }
      imprimerViaNavigateur(lignes, `Ticket ${commande.numero}`);
    } finally {
      setEnCours(false);
    }
  }

  async function connecter() {
    setMessage("");
    try {
      const appareil = await appairerImprimante();
      setEtatUsb("connectee");
      setNomImprimante(appareil.productName ?? "");
      setMessage("Imprimante connectée : les prochains tickets partiront directement.");
    } catch (err) {
      // NotFoundError = l'utilisateur a fermé le sélecteur sans choisir : pas une erreur.
      if (err instanceof Error && err.name !== "NotFoundError") setMessage(`Connexion impossible : ${err.message}`);
    }
  }

  async function deconnecter() {
    await oublierImprimante().catch(() => {});
    setMessage("Imprimante USB oubliée sur cet appareil.");
    await rafraichir();
  }

  return (
    <div className="flex flex-col gap-1">
      <Button type="button" variant="secondary" onClick={imprimer} disabled={enCours}>
        <Printer className="mr-1.5 h-4 w-4" />
        Imprimer le ticket
      </Button>
      {etatUsb === "non-connectee" && (
        <button type="button" onClick={connecter} className="flex items-center gap-1 font-body text-xs text-bleu hover:underline">
          <Usb className="h-3 w-3" /> Connecter l&apos;imprimante USB
        </button>
      )}
      {etatUsb === "connectee" && (
        <span className="flex items-center gap-1 font-body text-xs text-succes">
          <Usb className="h-3 w-3" /> {nomImprimante || "Imprimante USB"} prête
          <button type="button" onClick={deconnecter} className="ml-1 text-ardoise hover:underline">
            (oublier)
          </button>
        </span>
      )}
      {message && <span className="font-body text-xs text-ardoise">{message}</span>}
    </div>
  );
}
