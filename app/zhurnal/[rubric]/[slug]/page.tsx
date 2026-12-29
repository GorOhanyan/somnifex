import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import { mdToHtml, mdToPlain } from "@/lib/markdown";
import Prose from "@/components/journal/Prose";
import ArticleList from "@/components/journal/ArticleList";
import { Cover, Wrap, crumb } from "@/components/journal/art";
import { article, articles, fmtDate, linkFor, rubric } from "@/components/journal/data";

export const dynamicParams = false;
export const generateStaticParams = () => articles().map((a) => ({ rubric: a.rubric, slug: a.slug }));

export async function generateMetadata({ params }: { params: Promise<{ rubric: string; slug: string }> }): Promise<Metadata> {
  const p = await params;
  const a = article(p.rubric, p.slug);
  if (!a) return {};
  return { title: a.title, description: mdToPlain(a.body).slice(0, 160) };
}

export default async function Page({ params }: { params: Promise<{ rubric: string; slug: string }> }) {
  const p = await params;
  const a = article(p.rubric, p.slug);
  const r = rubric(p.rubric);
  if (!a || !r) notFound();
  const html = mdToHtml(a.body, linkFor);
  const more = articles().filter((x) => x.rubric === a.rubric && x.slug !== a.slug).slice(0, 3);
  return (
    <Shell lang="ru">
      <Wrap className="pt-8 md:pt-12">
        <nav className="flex flex-wrap gap-x-2">
          <Link href="/zhurnal/" className={crumb}>Журнал</Link>
          <span className="text-ink-3">/</span>
          <Link href={`/zhurnal/${r.slug}/`} className={crumb}>{r.title}</Link>
        </nav>
        <header className="rise mt-6 grid items-end gap-8 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div>
            <h1 className="font-display text-[clamp(30px,4vw,52px)] leading-[1.08] font-medium text-ink">{a.title}</h1>
            {a.date && <p className="mt-5 text-[15px] text-ink-2">{fmtDate(a.date)}</p>}
          </div>
          <Cover seed={a.slug} rubric={a.rubric} wide className="aspect-[16/9] w-full md:aspect-[4/3]" />
        </header>
        <article className="mt-12 md:mt-16 md:pl-[8.33%]">
          <Prose html={html} />
        </article>
      </Wrap>
      {more.length > 0 && (
        <section className="mt-16 bg-raised md:mt-24">
          <Wrap className="py-14 md:py-20">
            <h2 className="mb-8 font-display text-[clamp(24px,2.6vw,34px)] leading-[1.15] font-medium">Ещё в рубрике «{r.title}»</h2>
            <ArticleList items={more} />
          </Wrap>
        </section>
      )}
    </Shell>
  );
}
