"use client";

import { useFeteActive } from "@/hooks/useFeteActive";

/**
 * Bonnet de Noël posé sur le logo du header pendant la période de Noël (et en aperçu
 * ?fete=noel). À placer dans un parent `relative` contenant le logo.
 */
export default function ChapeauNoel() {
  const actif = useFeteActive();
  if (actif?.fete.id !== "noel") return null;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 52"
      // Position en style inline (et non en classes Tailwind arbitraires) : le bonnet reste
      // en place même si la feuille CSS n'est pas régénérée (cache du serveur de dev).
      style={{
        position: "absolute",
        top: -15,
        right: -10,
        width: 44,
        zIndex: 10,
        pointerEvents: "none",
        transform: "rotate(24deg)",
        filter: "drop-shadow(0 2px 2px rgba(0,0,0,0.25))",
      }}
    >
      {/* Bonnet rouge, pointe retombant vers la droite */}
      <path d="M8 40 C12 22 22 6 40 4 C50 3 58 10 60 22 C54 16 48 14 44 18 C42 26 46 34 50 40 Z" fill="#c8102e" />
      <path d="M40 4 C50 3 58 10 60 22 C55 17 49 15 45 18 C44 12 42 8 40 4 Z" fill="#a10d25" />
      {/* Bordure en fourrure */}
      <rect x="3" y="36" width="52" height="12" rx="6" fill="#ffffff" />
      <rect x="3" y="36" width="52" height="12" rx="6" fill="none" stroke="#e6eef8" strokeWidth="1.5" />
      {/* Pompon */}
      <circle cx="59" cy="24" r="5.5" fill="#ffffff" stroke="#e6eef8" strokeWidth="1.2" />
    </svg>
  );
}
