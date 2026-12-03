import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/axios";
import type { ConfigDelais } from "@/lib/pricing-constants";

export interface SettingsDTO {
  commandeMinimale: number;
  livraisonGratuiteActive: boolean;
  livraisonGratuiteSeuil: number;
  delais: ConfigDelais;
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data } = await api.get<SettingsDTO>("/settings");
      return data;
    },
  });
}
