import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import { PageHero } from "@/components/ui";
import SpreadReader from "@/components/tarot/SpreadReader";
import { Crumbs } from "@/components/tarot/Parts";
import { allCards, allSpreads, getSpread } from "@/components/tarot/data";

type P = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return allSpreads().filter((s) => s.slug !== "karta-dnya").map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const s = getSpread((await params).slug);
  if (!s) return {};
  return { title: `${s.name}: расклад Таро онлайн с толкованием`, description: s.description };
}

export default async function Page({ params }: P) {
  const { slug } = await params;
  const spread = getSpread(slug);
  if (!spread || slug === "karta-dnya") notFound();
  const index = allCards().map((c) => ({ slug: c.slug, name: c.name }));
  return (
    <Shell lang="ru">
      <div className="mx-auto max-w-[1320px] px-4 pt-6 sm:px-6">
        <Crumbs items={[{ href: "/taro/rasklady/", label: "Расклады" }, { label: spread.name }]} />
      </div>
      <div className="mx-auto max-w-[1320px] px-4 pt-8 sm:px-6 md:pt-12">
        <h1 className="rise font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium">{spread.name}</h1>
        <p className="mt-5 max-w-[60ch] text-[18px] leading-[1.5] text-ink-2">{spread.description}</p>
      </div>
      <div className="mx-auto max-w-[1320px] px-4 pt-10 pb-14 sm:px-6 md:pt-12">
        <SpreadReader spread={spread} index={index} />
      </div>
      {spread.positions.length > 1 && (
        <section className="border-t-2 border-ink">
          <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 md:py-20">
            <h2 className="font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">Позиции в раскладе</h2>
            <ol className="mt-8 max-w-[820px]">
              {spread.positions.map((p, i) => (
                <li key={p.name} className="grid grid-cols-[40px_minmax(0,1fr)] gap-3 border-b border-line py-4 text-[16px] leading-[1.5]">
                  <span className="font-display text-[18px] font-medium text-candle">{i + 1}</span>
                  <span>
                    <span className="font-semibold">{p.name}.</span> <span className="text-ink-2">{p.meaning}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}
    </Shell>
  );
}
