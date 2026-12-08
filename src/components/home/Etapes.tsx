import Container from "@/components/ui/Container";

const ETAPES = [
  { titre: "Vous commandez", texte: "Choisissez vos vêtements et votre adresse. Comptez deux minutes." },
  { titre: "On vient chercher", texte: "Nous vous appelons pour convenir de l'heure, puis un coursier passe chez vous." },
  { titre: "On lave et on repasse", texte: "Votre linge est traité en atelier, pièce par pièce, selon le tissu." },
  { titre: "On vous le rapporte", texte: "Propre et plié, à l'adresse de votre choix, dans le délai choisi." },
];

export default function Etapes() {
  return (
    <section className="py-14 sm:py-20">
      <Container>
        <h2 className="font-display text-2xl font-bold text-marine sm:text-3xl">Comment ça se passe</h2>
        <ol className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
          {ETAPES.map((e, i) => (
            <li key={e.titre} className="relative flex gap-4 lg:flex-col lg:gap-0">
              <span className="font-mono text-sm font-semibold text-bleu">0{i + 1}</span>
              <div className="lg:mt-3 lg:border-t lg:border-marine/15 lg:pt-4">
                <h3 className="font-display text-base font-bold text-marine">{e.titre}</h3>
                <p className="mt-1 font-body text-sm leading-relaxed text-ardoise">{e.texte}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
