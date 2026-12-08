/**
 * Impression USB directe depuis le navigateur (WebUSB — Chrome/Edge, HTTPS uniquement).
 *
 * Fonctionne d'office sur Android (câble OTG). Sous Windows, l'imprimante est en général
 * « réservée » par son pilote : claimInterface() échoue et l'appelant bascule alors sur
 * l'impression par le navigateur. Rien à faire côté utilisateur dans ce cas.
 */

// Types WebUSB minimaux (pas de dépendance @types/w3c-web-usb pour si peu).
interface UsbEndpoint {
  endpointNumber: number;
  direction: "in" | "out";
  type: "bulk" | "interrupt" | "isochronous";
}
interface UsbAlternate {
  interfaceClass: number;
  endpoints: UsbEndpoint[];
}
interface UsbInterface {
  interfaceNumber: number;
  alternates: UsbAlternate[];
}
interface UsbConfiguration {
  interfaces: UsbInterface[];
}
export interface UsbDevice {
  productName?: string;
  manufacturerName?: string;
  opened: boolean;
  configuration: UsbConfiguration | null;
  configurations: UsbConfiguration[];
  open(): Promise<void>;
  close(): Promise<void>;
  selectConfiguration(n: number): Promise<void>;
  claimInterface(n: number): Promise<void>;
  releaseInterface(n: number): Promise<void>;
  transferOut(endpoint: number, data: BufferSource): Promise<{ status: string }>;
  forget?(): Promise<void>;
}
interface Usb extends EventTarget {
  getDevices(): Promise<UsbDevice[]>;
  requestDevice(options: { filters: Record<string, number>[] }): Promise<UsbDevice>;
}

const CLASSE_IMPRIMANTE = 7;

function usb(): Usb | null {
  if (typeof navigator === "undefined" || !("usb" in navigator)) return null;
  return (navigator as unknown as { usb: Usb }).usb;
}

export function webUsbDisponible(): boolean {
  return usb() !== null && typeof window !== "undefined" && window.isSecureContext;
}

export function ecouterBranchements(rappel: () => void): () => void {
  const u = usb();
  if (!u) return () => {};
  u.addEventListener("connect", rappel);
  u.addEventListener("disconnect", rappel);
  return () => {
    u.removeEventListener("connect", rappel);
    u.removeEventListener("disconnect", rappel);
  };
}

/** Imprimante déjà autorisée sur cet appareil ET actuellement branchée, sinon null. */
export async function imprimanteAppairee(): Promise<UsbDevice | null> {
  const u = usb();
  if (!u) return null;
  const appareils = await u.getDevices();
  return appareils[0] ?? null;
}

/** Ouvre le sélecteur Chrome (nécessite un clic de l'utilisateur). */
export async function appairerImprimante(): Promise<UsbDevice> {
  const u = usb();
  if (!u) throw new Error("WebUSB indisponible sur ce navigateur.");
  return u.requestDevice({
    filters: [
      { classCode: CLASSE_IMPRIMANTE },
      // Identifiants fabricants courants des Xprinter (puces STM, NXP, Winbond).
      { vendorId: 0x0483 },
      { vendorId: 0x1fc9 },
      { vendorId: 0x0416 },
    ],
  });
}

export async function oublierImprimante(): Promise<void> {
  const appareil = await imprimanteAppairee();
  await appareil?.forget?.();
}

function trouverSortie(config: UsbConfiguration): { interfaceNumber: number; endpoint: number } | null {
  let repli: { interfaceNumber: number; endpoint: number } | null = null;
  for (const itf of config.interfaces) {
    for (const alt of itf.alternates) {
      const ep = alt.endpoints.find((e) => e.direction === "out" && e.type === "bulk");
      if (!ep) continue;
      const trouve = { interfaceNumber: itf.interfaceNumber, endpoint: ep.endpointNumber };
      if (alt.interfaceClass === CLASSE_IMPRIMANTE) return trouve;
      repli ??= trouve;
    }
  }
  return repli;
}

export async function envoyerUsb(appareil: UsbDevice, octets: Uint8Array): Promise<void> {
  if (!appareil.opened) await appareil.open();
  try {
    if (!appareil.configuration) await appareil.selectConfiguration(1);
    const sortie = appareil.configuration && trouverSortie(appareil.configuration);
    if (!sortie) throw new Error("Aucune sortie d'impression trouvée sur ce périphérique USB.");
    await appareil.claimInterface(sortie.interfaceNumber);
    try {
      for (let i = 0; i < octets.length; i += 4096) {
        const r = await appareil.transferOut(sortie.endpoint, octets.slice(i, i + 4096));
        if (r.status !== "ok") throw new Error(`Transfert USB : ${r.status}`);
      }
    } finally {
      await appareil.releaseInterface(sortie.interfaceNumber).catch(() => {});
    }
  } finally {
    // Libère l'imprimante pour les autres programmes entre deux tickets.
    await appareil.close().catch(() => {});
  }
}
