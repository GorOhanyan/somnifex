import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Shell from "@/components/Shell";
import { ButtonLink, PageHero, Section } from "@/components/ui";
import CardOfDay from "@/components/tarot/CardOfDay";
import { CardFace, SUIT_STYLE } from "@/components/tarot/CardFace";
import { CardGrid, SpreadList } from "@/components/tarot/Parts";
import { SUITS, allCards } from "@/components/tarot/data";
import { decksOf } from "@/components/decks/data";
import { deckHref } from "@/components/decks/types";

export const metadata: Metadata = {
  title: "Таро онлайн: расклады, карта дня и значение 78 карт",
  description: "Бесплатные расклады Таро онлайн с толкованием: карта дня, да или нет, три карты, кельтский крест, отношения. Значения всех 78 карт колоды Райдера — Уэйта.",
};

export default function Page() {
  const cards = allCards();
  const majors = cards.filter((c) => c.arcana === "major");
  const arches = [
    { s: "mag", c: "var(--lapis)", pt: "pt-10" },
    { s: "zvezda", c: "var(--candle)", pt: "pt-0" },
    { s: "solnce", c: "var(--ochre)", pt: "pt-16" },
  ];
  return (
    <Shell lang="ru">
      <PageHero
        title="Таро: расклады и значения карт"
        lead="Колода Райдера — Уэйта, 78 карт с подробными значениями. Вытяните расклад, прочтите, что говорит каждая карта в своей позиции, и попросите таролога связать их в один ответ."
        visual={
          <div className="mx-auto grid max-w-[520px] grid-cols-3 items-end gap-2 sm:gap-4">
            {arches.map((a, i) => (
              <div key={a.s} className={a.pt}>
                <CardFace slug={a.s} name={majors.find((m) => m.slug === a.s)?.name ?? a.s} arch tone={a.c} priority={i === 0} />
              </div>
            ))}
          </div>
        }
      >
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/taro/rasklady/tri-karty/">
            Сделать расклад
            <ArrowRight className="size-[18px]" strokeWidth={2} />
          </ButtonLink>
          <ButtonLink href="/taro/karty/" variant="secondary">
            Все карты
          </ButtonLink>
        </div>
      </PageHero>

      <Section band="paper2" title="Карта дня" lead="Одна карта на сутки: сегодня она ваша, завтра выпадет другая.">
        <CardOfDay />
      </Section>

      <Section title="Расклады" lead="От одной карты до кельтского креста. Каждый расклад показан так, как лягут карты.">
        <SpreadList />
      </Section>

      <Section
        band="ink"
        title="Колоды"
        lead="Гадайте не только на Райдере — Уэйте: у каждой колоды свои образы и толкования, расклады общие."
        aside={
          <Link href="/taro/kolody/" className="font-medium text-ochre underline decoration-2 underline-offset-4 hover:decoration-[3px]">
            Все колоды
          </Link>
        }
      >
        <ul className="flex flex-wrap gap-2">
          {decksOf("tarot").map((d) => (
            <li key={d.slug}>
              <Link href={deckHref(d)} className="inline-flex min-h-11 items-center rounded-full border-2 border-bg/40 px-5 text-[15px] font-medium transition-colors duration-150 hover:border-bg hover:bg-bg hover:text-ink">
                {d.name}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/orakuly/lenorman/" className="inline-flex min-h-11 items-center rounded-full border-2 border-bg/40 px-5 text-[15px] font-medium transition-colors duration-150 hover:border-bg hover:bg-bg hover:text-ink">
              Таро Ленорман
            </Link>
          </li>
        </ul>
      </Section>

      <Section
        title="Старшие арканы"
        aside={
          <Link href="/taro/karty/" className="font-medium text-candle underline decoration-2 underline-offset-4 hover:decoration-[3px]">
            Все 78 карт
          </Link>
        }
        className="border-t-2 border-ink"
      >
        <CardGrid cards={majors} />
        <ul className="mt-1 grid gap-1 sm:grid-cols-2 lg:grid-cols-4">
          {SUITS.map((s) => {
            const st = SUIT_STYLE[s.slug];
            return (
              <li key={s.slug}>
                <Link href={`/taro/karty/#${s.slug}`} className={`flex h-full min-h-[112px] flex-col justify-end p-5 transition-colors duration-150 ${st.block} ${st.fg} ${st.hover}`}>
                  <span className="font-display text-[20px] leading-[1.2] font-medium">{s.name}</span>
                  <span className="mt-1 text-[15px] leading-[1.4]">{s.note}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Section>
    </Shell>
  );
}
