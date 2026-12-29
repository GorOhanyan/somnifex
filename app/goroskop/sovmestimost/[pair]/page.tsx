import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import { Container } from "@/components/pages";
import Rating from "@/components/goroskop/Rating";
import SignTile from "@/components/goroskop/SignTile";
import { allPairs, getCompat, parsePair, signLink } from "@/components/goroskop/data";
import { mdToHtml } from "@/lib/markdown";

export const dynamicParams = false;
export const generateStaticParams = () => allPairs().map((pair) => ({ pair }));

export async function generateMetadata({ params }: { params: Promise<{ pair: string }> }): Promise<Metadata> {
  const p = parsePair((await params).pair);
  if (!p) return {};
  const [a, b] = p;
  return {
    title: `Совместимость ${a.name} и ${b.name}: любовь, дружба, брак`,
    description: `Насколько совместимы ${a.name} и ${b.name}. Оценка в любви, дружбе и браке, сильные стороны пары и трудности.`,
  };
}

function Score({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={`flex flex-col justify-between rounded-3xl p-6 ${tone}`}>
      <div className="text-[16px] font-medium">{label}</div>
      <div className="mt-8">
        <div className="flex items-baseline gap-2">
          <span className="font-display text-[56px] leading-none font-medium">{value}</span>
          <span className="text-[14px] opacity-80">из 10</span>
        </div>
        <Rating value={value} max={10} label={label} className="mt-4 w-full" seg="h-2 flex-1" />
      </div>
    </div>
  );
}

export default async function Page({ params }: { params: Promise<{ pair: string }> }) {
  const p = parsePair((await params).pair);
  if (!p) notFound();
  const [a, b] = p;
  const c = getCompat(a.slug, b.slug);
  return (
    <Shell lang="ru">
      <Container className="pt-6 pb-16 md:pt-10">
        <nav className="mb-6 flex flex-wrap gap-2 text-[14px] text-ink-2">
          <Link href="/goroskop/" className="underline decoration-2 underline-offset-4 transition-colors duration-150 hover:text-candle">Гороскопы</Link>
          <span aria-hidden>/</span>
          <Link href="/goroskop/sovmestimost/" className="underline decoration-2 underline-offset-4 transition-colors duration-150 hover:text-candle">Совместимость</Link>
        </nav>
        <div className="rise grid items-center gap-8 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <h1 className="font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium text-balance">
            Совместимость {a.name} и {b.name}
          </h1>
          <div className="flex items-center justify-start gap-3 md:justify-end" aria-hidden>
            <SignTile slug={a.slug} className="size-28 sm:size-36" round="rounded-t-full rounded-b-2xl" glyph="size-3/5" />
            <span className="font-display text-[28px] font-medium">+</span>
            <SignTile slug={b.slug} className="size-28 sm:size-36" round="rounded-t-full rounded-b-2xl" glyph="size-3/5" />
          </div>
        </div>

        {c ? (
          <>
            <div className="mt-10 grid gap-1 sm:grid-cols-3">
              <Score label="Любовь" value={c.score_love} tone="bg-candle text-on-accent" />
              <Score label="Дружба" value={c.score_friendship} tone="bg-ochre text-ink" />
              <Score label="Брак" value={c.score_marriage} tone="bg-lapis text-bg" />
            </div>
            <div className="prose-dream mt-12 max-w-[720px]" dangerouslySetInnerHTML={{ __html: mdToHtml(c.text, signLink) }} />
          </>
        ) : (
          <p className="mt-10 max-w-[720px] rounded-3xl border-2 border-ink bg-card p-6 text-[16px] leading-[1.5] text-ink-2">
            Подробный разбор этой пары ещё готовится. Пока загляните на страницы знаков: у каждого есть описание характера, любви и семьи.
          </p>
        )}

        <div className="mt-14 grid max-w-[820px] gap-1 sm:grid-cols-2">
          {[a, b].map((s) => (
            <Link key={s.slug} href={`/goroskop/${s.slug}/`} className="group bg-raised p-6 transition-colors duration-150 hover:bg-ink hover:text-bg">
              <div className="flex items-center gap-3">
                <SignTile slug={s.slug} className="size-12" />
                <span className="font-display text-[20px] font-medium">{s.name}</span>
              </div>
              <p className="mt-3 text-[15px] leading-[1.5] opacity-85">{s.summary}</p>
            </Link>
          ))}
        </div>
      </Container>
    </Shell>
  );
}
