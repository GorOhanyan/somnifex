import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import { Wrap, crumb } from "@/components/journal/art";
import { names } from "@/components/journal/data";
import { chip } from "@/components/ui";
import { aiName } from "@/components/journal/aiNames";
import { mdToHtml } from "@/lib/markdown";

export const dynamicParams = true;
export const revalidate = 300;
export const generateStaticParams = () => names().map((n) => ({ slug: n.slug }));

/** A base name, or one added from a search (AI described). */
async function find(slug: string) {
  const b = names().find((n) => n.slug === slug);
  if (b) return { ...b, description: "", ai: false, approved: true };
  const a = await aiName(slug);
  return a ? { slug: a.slug, name: a.name, hy: "", letter: a.letter, gender: a.gender, meaning: a.meaning, description: a.description, ai: true, approved: a.approved } : null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const n = await find((await params).slug);
  if (!n) return {};
  return { robots: n.approved ? undefined : { index: false }, title: `Значение имени ${n.name.split("(")[0].trim()}`, description: `${n.name}: ${n.meaning}`.slice(0, 160) };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const n = await find((await params).slug);
  if (!n) notFound();
  const same = names().filter((x) => x.letter === n.letter && x.gender === n.gender && x.slug !== n.slug).slice(0, 8);
  const m = n.gender === "m";
  return (
    <Shell lang="ru">
      <Wrap className="pt-8 md:pt-12">
        <nav><Link href="/imena/" className={crumb}>Значение имён</Link></nav>
        <div className="rise mt-6 grid items-center gap-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className={`grid aspect-[4/3] place-items-center ${m ? "bg-lapis text-bg" : "bg-candle text-on-accent"}`}>
            <span className="grid size-[58%] place-items-center rounded-full bg-ochre font-display text-[clamp(72px,12vw,160px)] leading-none text-ink">{n.letter}</span>
          </div>
          <div>
            <h1 className="font-display text-[clamp(30px,4vw,52px)] leading-[1.08] font-medium">Значение имени {n.name}</h1>
            <p className="mt-4 text-[17px] text-ink-2">{m ? "Мужское имя" : "Женское имя"}</p>
            <p className="mt-6 max-w-[60ch] text-[20px] leading-[1.55] text-ink">{n.meaning}</p>
          </div>
        </div>
        {n.description && (
          <div className="mt-14 max-w-[760px] border-t-2 border-ink pt-8">
            <div className="prose-dream" dangerouslySetInnerHTML={{ __html: mdToHtml(n.description, () => null) }} />
            {n.ai && (
              <p className="mt-8 text-[14px] text-ink-2">
                Описание составлено ИИ{n.approved ? " и проверено редакцией" : ", редакция его ещё проверит"}.
              </p>
            )}
          </div>
        )}
        {same.length > 0 && (
          <aside className="mt-16 border-t-2 border-ink pt-8 pb-20">
            <h2 className="font-display text-[clamp(22px,2.4vw,30px)] leading-[1.15] font-medium">Другие {m ? "мужские" : "женские"} имена на букву {n.letter}</h2>
            <ul className="mt-6 flex flex-wrap gap-2">
              {same.map((x) => (
                <li key={x.slug}><Link href={`/imena/${x.slug}/`} className={chip}>{x.name.split("(")[0].trim()}</Link></li>
              ))}
            </ul>
          </aside>
        )}
      </Wrap>
    </Shell>
  );
}
