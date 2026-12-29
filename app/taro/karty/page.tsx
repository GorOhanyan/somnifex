import type { Metadata } from "next";
import Shell from "@/components/Shell";
import { PageHero } from "@/components/ui";
import CardBrowser from "@/components/tarot/CardBrowser";
import { Crumbs } from "@/components/tarot/Parts";
import { SUITS, allCards } from "@/components/tarot/data";

export const metadata: Metadata = {
  title: "Значение карт Таро: все 78 карт колоды Райдера — Уэйта",
  description: "Энциклопедия Таро: значение 22 старших арканов и 56 младших карт в прямом и перевёрнутом положении, в любви, работе и в раскладе «да или нет».",
};

export default function Page() {
  const cards = allCards().map((c) => ({ slug: c.slug, name: c.name, arcana: c.arcana, suit: c.suit }));
  const groups = [
    { slug: "major", name: "Старшие арканы", note: "Главные события и повороты жизни" },
    ...SUITS.map((s) => ({ slug: s.slug as string, name: s.name, note: s.note })),
  ];
  return (
    <Shell lang="ru">
      <div className="mx-auto max-w-[1320px] px-4 pt-6 sm:px-6">
        <Crumbs items={[{ label: "Карты" }]} />
      </div>
      <PageHero
        title="Значение карт Таро"
        lead="Колода Райдера — Уэйта: 22 старших аркана про главные события жизни и 56 младших карт четырёх мастей про повседневность."
      />
      <div className="mx-auto max-w-[1320px] px-4 pb-16 sm:px-6 md:pb-20">
        <CardBrowser cards={cards} groups={groups} />
      </div>
    </Shell>
  );
}
