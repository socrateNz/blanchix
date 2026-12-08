import Link from "next/link";
import Logo from "@/components/brand/Logo";
import ChapeauNoel from "@/components/brand/ChapeauNoel";
import CompteIcon from "@/components/layout/CompteIcon";
import CompteMenu from "@/components/layout/CompteMenu";

export default function Header() {
  return (
    <header className="[grid-area:1/1] sticky top-3 z-30 mt-3 sm:mt-4 w-[calc(100%-1rem)] max-w-6xl self-start justify-self-center rounded-full bg-white/95 shadow-md shadow-marine/10 ring-1 ring-marine/8 backdrop-blur-xl sm:top-4 sm:w-[calc(100%-2rem)]">
      <div className="flex items-center justify-between gap-4 py-1 pl-1.5 pr-2">
        <Link href="/" aria-label="Blanchix — accueil" className="relative block">
          <Logo />
          <ChapeauNoel />
        </Link>
        <nav className="hidden items-center gap-7 font-body text-sm font-medium text-ardoise sm:flex">
          <Link href="/comment-ca-marche" className="transition-colors hover:text-marine">
            Comment ça marche
          </Link>
          <Link href="/#tarifs" className="transition-colors hover:text-marine">
            Tarifs
          </Link>
          <Link href="/suivi" className="transition-colors hover:text-marine">
            Suivre une commande
          </Link>
        </nav>

        {/* Desktop : Se connecter, ou — une fois connecté — un menu regroupant
            Commander/Mon compte/Se déconnecter plutôt que plusieurs boutons séparés. */}
        <div className="hidden sm:block">
          <CompteMenu />
        </div>

        {/* Mobile : Commander vit déjà dans le bouton central de la tab bar — ce coin devient
            l'accès au compte à la place. */}
        <div className="sm:hidden">
          <CompteIcon />
        </div>
      </div>
    </header>
  );
}
