import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import { Container } from "@/components/pages";
import Glyph from "@/components/goroskop/Glyph";
import SignTile from "@/components/goroskop/SignTile";
import { EL_BG, EL_OF } from "@/components/goroskop/elements";
import SignTabs from "@/components/goroskop/SignTabs";
import { SLUGS, allSigns, getSign, signLink } from "@/components/goroskop/data";
import { mdToHtml } from "@/lib/markdown";

export const dynamicParams = false;
export const generateStaticParams = () => SLUGS.map((sign) => ({ sign }));

export async function generateMetadata({ params }: { params: Promise<{ sign: string }> }): Promise<Metadata> {
  const s = getSign((await params).sign);
  if (!s) return {};
  return {
    title: `Гороскоп ${s.name} на сегодня, завтра, неделю и месяц`,
    description: `Гороскоп для знака ${s.name} (${s.dates}) по реальным транзитам планет. Характер, любовь, работа, здоровье, мужчина и женщина ${s.name}.`,
  };
}

const PARTS: { id: keyof ReturnType<typeof allSigns>[number]["sections"]; label: string }[] = [
  { id: "character", label: "Характер" },
  { id: "love", label: "В любви" },
  { id: "work", label: "Работа и деньги" },
  { id: "health", label: "Здоровье" },
  { id: "strengths", label: "Сильные и слабые стороны" },
  { id: "man", label: "Мужчина" },
  { id: "woman", label: "Женщина" },
  { id: "stones", label: "Камни и цвета" },
];

export default async function Page({ params }: { params: Promise<{ sign: string }> }) {
  const s = getSign((await params).sign);
  if (!s) notFound();
  const facts = [
    ["Даты", s.dates],
    ["Стихия", s.element],
    ["Качество", s.modality],
    ["Управитель", s.ruler],
  ];
  const big = EL_BG[EL_OF[s.slug]];
  return (
    <Shell lang="ru">
      <Container className="grid items-center gap-10 pt-6 pb-12 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:pt-10 md:pb-16">
        <div className="rise">
          <nav className="mb-6 text-[14px] text-ink-2">
            <Link href="/goroskop/" className="underline decoration-2 underline-offset-4 transition-colors duration-150 hover:text-candle">Гороскопы</Link>
          </nav>
          <h1 className="font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium">Гороскоп {s.name}</h1>
          <p className="mt-5 max-w-[46ch] text-[18px] leading-[1.5] text-ink-2">{s.summary}</p>
          <dl className="mt-8 grid max-w-[560px] grid-cols-2 gap-1">
            {facts.map(([k, v]) => (
              <div key={k} className="bg-raised p-4">
                <dt className="text-[14px] text-ink-2">{k}</dt>
                <dd className="mt-1 text-[16px] font-medium text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="fade mx-auto w-full max-w-[420px]">
          <div className={`relative grid aspect-square place-items-center rounded-t-full rounded-b-[32px] ${big}`} aria-hidden>
            <Glyph slug={s.slug} className="size-[58%]" stroke={1.4} />
            <span className="absolute bottom-5 left-6 font-display text-[18px] font-medium">{s.name}</span>
            <span className="absolute right-6 bottom-5 text-[14px] opacity-85">{s.dates}</span>
          </div>
        </div>
      </Container>

      <Container className="mt-4">
        <div className="max-w-[820px]">
          <SignTabs sign={s.slug} />
        </div>
      </Container>

      <Container className="mt-20">
        <div className="max-w-[720px]">
          <h2 className="font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">Знак {s.name}: подробно</h2>
          <nav aria-label="Разделы" className="mt-6 flex flex-wrap gap-2">
            {PARTS.map((p) => (
              <a key={p.id} href={`#${p.id}`} className="inline-flex min-h-9 items-center rounded-full border-2 border-ink px-4 text-[15px] font-medium text-ink transition-colors duration-150 hover:bg-ink hover:text-bg">
                {p.label}
              </a>
            ))}
          </nav>
          <div className="mt-10 space-y-12">
            {PARTS.map((p) => (
              <section key={p.id} id={p.id} className="scroll-mt-24">
                <div className="prose-dream" dangerouslySetInnerHTML={{ __html: mdToHtml(s.sections[p.id], signLink) }} />
              </section>
            ))}
          </div>
        </div>
      </Container>

      <section className="mt-20 bg-raised">
        <Container className="py-14 md:py-16">
          <h2 className="mb-8 font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">Совместимость {s.name}</h2>
          <div className="grid grid-cols-3 gap-1 sm:grid-cols-4 lg:grid-cols-6">
            {allSigns().map((o) => {
              const [a, b] = SLUGS.indexOf(s.slug) <= SLUGS.indexOf(o.slug) ? [s.slug, o.slug] : [o.slug, s.slug];
              return (
                <Link
                  key={o.slug}
                  href={`/goroskop/sovmestimost/${a}-${b}/`}
                  className="flex min-h-[88px] flex-col items-center justify-center gap-1.5 bg-card text-[14px] font-medium text-ink transition-colors duration-150 hover:bg-ink hover:text-bg"
                >
                  <span className="sr-only">{s.name} и </span>
                  <SignTile slug={o.slug} className="size-9" round="rounded-lg" glyph="size-3/5" />
                  {o.name}
                </Link>
              );
            })}
          </div>
        </Container>
      </section>
    </Shell>
  );
}
