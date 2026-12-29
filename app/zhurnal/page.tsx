import type { Metadata } from "next";
import Link from "next/link";
import Shell from "@/components/Shell";
import { PageHero, Section, chip } from "@/components/ui";
import ArticleList from "@/components/journal/ArticleList";
import JournalSearch from "@/components/journal/JournalSearch";
import { Cover, Wrap } from "@/components/journal/art";
import { articleWord, articles, articlesIn, rubrics } from "@/components/journal/data";

export const metadata: Metadata = {
  title: "Журнал: астрология, нумерология, сны и армянские традиции",
  description: "Статьи по астрологии, таро, нумерологии и снам, а также материалы старого армянского сонника в русском переводе.",
};

export default function Page() {
  const all = articles();
  const rs = rubrics();
  return (
    <Shell lang="ru">
      <PageHero
        title="Журнал"
        lead="Статьи и справочники по астрологии, таро, нумерологии и снам. Здесь же материалы старого армянского сайта в русском переводе."
        visual={
          <ul className="grid grid-cols-4 gap-1" aria-hidden>
            {rs.slice(0, 12).map((r) => (
              <li key={r.slug}><Cover seed={r.slug} rubric={r.slug} className="aspect-square w-full" /></li>
            ))}
          </ul>
        }
      >
        <JournalSearch />
        <ul className="mt-6 flex flex-wrap gap-2">
          {rs.map((r) => (
            <li key={r.slug}><Link href={`/zhurnal/${r.slug}/`} className={chip}>{r.title}</Link></li>
          ))}
        </ul>
      </PageHero>

      <Wrap className="pb-16 md:pb-20">
        <h2 className="mb-8 font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">Последние статьи</h2>
        <ArticleList items={all.slice(0, 12)} showRubric />
      </Wrap>

      <Section band="paper2" title="Рубрики">
        <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-4">
          {rs.map((r) => {
            const n = articlesIn(r.slug).length;
            return (
              <li key={r.slug}>
                <Link href={`/zhurnal/${r.slug}/`} className="group flex h-full flex-col bg-bg transition-colors duration-150 hover:bg-ink hover:text-bg">
                  <Cover seed={r.slug} rubric={r.slug} wide className="aspect-[16/7] w-full" />
                  <span className="flex flex-1 flex-col p-5">
                    <span className="font-display text-[19px] leading-[1.25] font-medium">{r.title}</span>
                    <span className="mt-2 text-[15px] text-ink-2 group-hover:text-bg/75">{r.description}</span>
                    <span className="mt-auto pt-4 text-[14px] text-ink-2 tabular-nums group-hover:text-bg/75">{n > 0 ? `${n} ${articleWord(n)}` : "Скоро"}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Section>
    </Shell>
  );
}
