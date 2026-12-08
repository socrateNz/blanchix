import Link from "next/link";
import Container from "@/components/ui/Container";
import { buttonClasses } from "@/components/ui/Button";

export default function CtaBand() {
  return (
    <section className="pb-14 sm:pb-20">
      <Container>
        <div className="bg-brand-gradient flex flex-col items-start gap-5 rounded-2xl px-6 py-9 sm:flex-row sm:items-center sm:justify-between sm:px-10">
          <div>
            <h2 className="font-display text-xl font-bold text-white sm:text-2xl">Une pile de linge qui attend ?</h2>
            <p className="mt-1 font-body text-sm text-white/80">
              Commandez maintenant, nous vous appelons pour fixer l&apos;heure de collecte.
            </p>
          </div>
          <Link href="/commander" className={buttonClasses("primary", "bg-white! text-marine! hover:bg-brume! shrink-0 px-7")}>
            Commander
          </Link>
        </div>
      </Container>
    </section>
  );
}
