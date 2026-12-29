import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Shell from "@/components/Shell";
import { ButtonLink } from "@/components/ui";
import { CardFace } from "@/components/tarot/CardFace";
import { Crumbs } from "@/components/tarot/Parts";
import { allCards, getCard, hasText, suitName } from "@/components/tarot/data";
import { mdToHtml, mdToPlain } from "@/lib/markdown";

type P = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return allCards().map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = getCard((await params).slug);
  if (!c) return {};
  const desc = hasText(c)
    ? mdToPlain(c.upright).slice(0, 170)
    : `Значение карты ${c.name} в колоде Таро Райдера — Уэйта.`;
  return { title: `${c.name}: значение карты Таро`, description: desc };
}

const link = () => null;

export default async function Page({ params }: P) {
  const { slug } = await params;
  const card = getCard(slug);
  if (!card) notFound();
  const all = allCards();
  const i = all.findIndex((c) => c.slug === slug);
  const prev = all[(i + all.length - 1) % all.length];
  const next = all[(i + 1) % all.length];
  const sections: [string, string][] = [
    ["Прямое положение", card.upright],
    ["Перевёрнутое положение", card.reversed],
    ["В любви и отношениях", card.love],
    ["В работе и деньгах", card.work],
    ["Совет карты", card.advice],
  ];
  const meta = card.arcana === "major" ? "Старший аркан" : `Младший аркан, ${suitName(card.suit)}`;
  return (
    <Shell lang="ru">
      <div className="mx-auto max-w-[1320px] px-4 pt-6 sm:px-6">
        <Crumbs items={[{ href: "/taro/karty/", label: "Карты" }, { label: card.name }]} />
      </div>
      <div className="mx-auto grid max-w-[1320px] gap-10 px-4 pt-8 pb-14 sm:px-6 md:grid-cols-[minmax(0,360px)_minmax(0,1fr)] md:gap-16 md:pt-12">
        <div className="mx-auto w-full max-w-[260px] md:sticky md:top-24 md:max-w-none md:self-start">
          <CardFace slug={card.slug} name={card.name} arch priority />
        </div>
        <article className="max-w-[760px]">
          <p className="text-[15px] font-medium text-ink-2">
            {meta}
            {card.arcana === "major" && typeof card.number === "number" ? `, номер ${card.number}` : ""}
          </p>
          <h1 className="rise mt-2 font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium">{card.name}</h1>
          {card.keywords.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2">
              {card.keywords.map((k) => (
                <li key={k} className="inline-flex min-h-9 items-center rounded-full border-2 border-ink px-4 text-[15px] font-medium">
                  {k}
                </li>
              ))}
            </ul>
          )}
          {card.yes_no && (
            <p className="mt-6 inline-flex items-center gap-3 rounded-full bg-raised px-5 py-2 text-[16px]">
              В раскладе «да или нет»: <span className="font-semibold text-candle">{card.yes_no}</span>
            </p>
          )}
          {hasText(card) ? (
            sections
              .filter(([, t]) => t.trim())
              .map(([h, t]) => (
                <section key={h} className="mt-10 border-t-2 border-ink pt-6">
                  <h2 className="font-display text-[clamp(22px,2.4vw,30px)] leading-[1.15] font-medium">{h}</h2>
                  <div className="prose-dream mt-4 max-w-[60ch]" dangerouslySetInnerHTML={{ __html: mdToHtml(t, link) }} />
                </section>
              ))
          ) : (
            <p className="mt-10 text-[16px] text-ink-2">Описание этой карты готовится.</p>
          )}
          <div className="mt-12">
            <ButtonLink href="/taro/rasklady/tri-karty/">
              Сделать расклад
              <ArrowRight className="size-[18px]" strokeWidth={2} />
            </ButtonLink>
          </div>
        </article>
      </div>
      <nav aria-label="Соседние карты" className="mx-auto grid max-w-[1320px] gap-3 px-4 pb-16 sm:grid-cols-2 sm:px-6">
        <Link href={`/taro/karty/${prev.slug}/`} className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-ink px-5 font-medium transition-colors duration-150 hover:bg-ink hover:text-bg">
          <ArrowLeft className="size-[18px]" strokeWidth={2} />
          {prev.name}
        </Link>
        <Link href={`/taro/karty/${next.slug}/`} className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-ink px-5 font-medium transition-colors duration-150 hover:bg-ink hover:text-bg sm:justify-end">
          {next.name}
          <ArrowRight className="size-[18px]" strokeWidth={2} />
        </Link>
      </nav>
    </Shell>
  );
}
