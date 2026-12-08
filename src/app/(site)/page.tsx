import Hero from "@/components/home/Hero";
import Etapes from "@/components/home/Etapes";
import Tarifs from "@/components/home/Tarifs";
import CtaBand from "@/components/home/CtaBand";
import ComptePageContent from "@/components/compte/ComptePageContent";
import { getSessionUser } from "@/lib/session";
import { dbConnect } from "@/lib/mongodb";
import User from "@/models/User";
import CatalogItem from "@/models/CatalogItem";
import DeliveryZone from "@/models/DeliveryZone";
import { configDelais, getSettings, prixEffectif } from "@/services/settings";
import { DELAIS_PAR_DEFAUT, type ConfigDelais } from "@/lib/pricing-constants";

interface DonneesAccueil {
  articles: { nom: string; prix: number }[];
  zones: { nom: string; quartiers: string; prix: number }[];
  seuil: number | null;
  delais: ConfigDelais;
}

// Vraies données (tarifs, zones, délais) : l'accueil répond aux questions qu'un client se pose
// avant de commander, au lieu d'un texte générique.
async function chargerDonnees(): Promise<DonneesAccueil> {
  const [settings, items, zonesBrutes] = await Promise.all([
    getSettings(),
    CatalogItem.find({ actif: true }).select("nom prixUnitaire").lean(),
    DeliveryZone.find({ actif: true }).sort({ ordreAffichage: 1, nom: 1 }).select("nom prix").lean(),
  ]);
  return {
    articles: items
      .map((i) => ({ nom: i.nom, prix: prixEffectif(i.prixUnitaire, settings) }))
      .sort((a, b) => a.nom.localeCompare(b.nom, "fr", { sensitivity: "base", numeric: true })),
    // « Zone A : village, bilonguè, … » → nom « Zone A » + liste des quartiers à part.
    zones: zonesBrutes.map((z) => {
      const [nom, ...reste] = z.nom.split(":");
      return { nom: nom.trim(), quartiers: reste.join(":").trim(), prix: z.prix };
    }),
    seuil: settings.livraisonGratuiteActive && settings.livraisonGratuiteSeuil > 0 ? settings.livraisonGratuiteSeuil : null,
    delais: configDelais(settings),
  };
}

export default async function Home() {
  const sessionUser = await getSessionUser();
  // Client connecté : son espace (qui, lui, ne peut pas fonctionner sans la base).
  if (sessionUser) {
    await dbConnect();
    const user = await User.findById(sessionUser.id).lean();
    if (user) return <ComptePageContent user={user} />;
  }

  // Visiteur avec base injoignable (Atlas en pause, IP non autorisée…) : l'accueil reste affiché,
  // simplement sans tarifs ni zones, plutôt qu'une page d'erreur 500 pour tout le monde.
  let donnees: DonneesAccueil = { articles: [], zones: [], seuil: null, delais: DELAIS_PAR_DEFAUT };
  try {
    await dbConnect();
    donnees = await chargerDonnees();
  } catch (err) {
    console.error("[accueil] données indisponibles, affichage sans tarifs ni zones :", err);
  }

  const { articles, zones, seuil, delais } = donnees;
  const prixMin = articles.length ? Math.min(...articles.map((a) => a.prix)) : null;

  return (
    <main>
      <div className="bg-brand-gradient">
        <Hero prixMin={prixMin} livraisonGratuiteSeuil={seuil} delais={delais} />
      </div>
      <Etapes />
      <Tarifs articles={articles} zones={zones} livraisonGratuiteSeuil={seuil} />
      <CtaBand />
    </main>
  );
}
