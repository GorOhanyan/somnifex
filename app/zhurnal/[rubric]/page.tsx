import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import { PageHero, chip, chipOn } from "@/components/ui";
import ArticleList from "@/components/journal/ArticleList";
import { Cover, Wrap, crumb } from "@/components/journal/art";
import { articlesIn, rubric, rubrics } from "@/components/journal/data";

export const dynamicParams = false;
export const generateStaticParams = () => rubrics().map((r) => ({ rubric: r.slug }));

export async function generateMetadata({ params }: { params: Promise<{ rubric: string }> }): Promise<Metadata> {
  const r = rubric((await params).rubric);
  if (!r) return {};
  return { title: `${r.title}: журнал`, description: r.description };
}

export default async function Page({ params }: { params: Promise<{ rubric: string }> }) {
  const r = rubric((await params).rubric);
  if (!r) notFound();
  const items = articlesIn(r.slug);
  return (
    <Shell lang="ru">
      <PageHero
        kicker={<Link href="/zhurnal/" className={crumb}>Журнал</Link>}
        title={r.title}
        lead={r.description}
        visual={<Cover seed={r.slug} rubric={r.slug} wide className="aspect-[4/3] w-full" />}
      >
        <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {rubrics().map((x) => (
            <li key={x.slug}><Link href={`/zhurnal/${x.slug}/`} className={`${x.slug === r.slug ? chipOn : chip} whitespace-nowrap`}>{x.title}</Link></li>
          ))}
        </ul>
      </PageHero>
      <Wrap className="pb-20">
        {items.length ? (
          <ArticleList items={items} />
        ) : (
          <p className="rounded-3xl border-2 border-ink bg-card p-6 text-[17px] text-ink-2">В этой рубрике пока нет статей.</p>
        )}
      </Wrap>
    </Shell>
  );
}
