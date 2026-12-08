import Link from "next/link";
import Logo from "@/components/brand/Logo";
import Container from "@/components/ui/Container";

const LIENS = [
  { href: "/commander", label: "Commander" },
  { href: "/comment-ca-marche", label: "Comment ça marche" },
  { href: "/#tarifs", label: "Tarifs et zones" },
  { href: "/suivi", label: "Suivre une commande" },
  { href: "/connexion", label: "Mon compte" },
];

export default function Footer() {
  return (
    <footer className="bg-marine">
      <Container className="grid gap-8 py-12 sm:grid-cols-[1fr_auto]">
        <div>
          <span className="inline-block rounded-xl bg-white p-1.5">
            <Logo size="sm" />
          </span>
          <p className="mt-4 max-w-xs font-body text-sm leading-relaxed text-white/70">
            Pressing à domicile à Douala : collecte, lavage, repassage et livraison.
          </p>
        </div>
        <nav aria-label="Pied de page" className="grid grid-cols-2 gap-x-10 gap-y-2.5 font-body text-sm sm:grid-cols-1">
          {LIENS.map((l) => (
            <Link key={l.href} href={l.href} className="text-white/80 transition-colors hover:text-white">
              {l.label}
            </Link>
          ))}
        </nav>
      </Container>
      <div className="border-t border-white/10">
        <Container className="py-5 font-body text-xs text-white/50">© {new Date().getFullYear()} Blanchix · Douala, Cameroun</Container>
      </div>
    </footer>
  );
}
