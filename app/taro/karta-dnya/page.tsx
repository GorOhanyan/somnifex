import type { Metadata } from "next";
import Link from "next/link";
import Shell from "@/components/Shell";
import { PageHero, Section } from "@/components/ui";
import CardOfDay from "@/components/tarot/CardOfDay";
import { Crumbs, SpreadList } from "@/components/tarot/Parts";

export const metadata: Metadata = {
  title: "Карта дня Таро: что подскажет сегодня",
  description: "Ваша карта дня Таро с толкованием и советом. Карта меняется раз в сутки и остаётся той же при каждом заходе в этот день.",
};

export default function Page() {
  return (
    <Shell lang="ru">
      <div className="mx-auto max-w-[1320px] px-4 pt-6 sm:px-6">
        <Crumbs items={[{ label: "Карта дня" }]} />
      </div>
      <PageHero
        title="Карта дня"
        lead="Одна карта на сутки. Она не меняется, сколько ни обновляй страницу, а завтра вам выпадет другая."
      />
      <Section band="paper2">
        <CardOfDay full />
      </Section>
      <Section title="Если нужен ответ на вопрос">
        <SpreadList />
        <p className="mt-8 text-[16px] text-ink-2">
          Хотите изучить колоду? Откройте{" "}
          <Link href="/taro/karty/" className="font-medium text-candle underline decoration-2 underline-offset-4 hover:decoration-[3px]">
            значения всех карт
          </Link>
          .
        </p>
      </Section>
    </Shell>
  );
}
