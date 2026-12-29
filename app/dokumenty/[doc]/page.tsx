import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Shell from "@/components/Shell";
import { PageHero } from "@/components/ui";
import { Wrap } from "@/components/journal/art";
import Prose from "@/components/journal/Prose";
import { mdToHtml } from "@/lib/markdown";
import { DOCS, docHref, getOperator, readDoc } from "@/lib/legal";

export const dynamicParams = false;
export const revalidate = 60;

export function generateStaticParams() {
  return DOCS.map((d) => ({ doc: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const { doc } = await params;
  const d = DOCS.find((x) => x.slug === doc);
  return d ? { title: d.title, description: d.lead, alternates: { canonical: `/dokumenty/${d.slug}/` } } : {};
}

export default async function Page({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  const d = DOCS.find((x) => x.slug === doc);
  if (!d) notFound();
  const html = mdToHtml(readDoc(d.slug, await getOperator()), docHref);
  return (
    <Shell lang="ru">
      <div className="[&>section]:md:grid-cols-1 [&>section]:md:pb-10">
        <PageHero kicker={<Link href="/dokumenty/" className="hover:text-ink">Документы</Link>} title={d.title} />
      </div>
      <Wrap className="pb-20">
        <div className="border-t-2 border-ink pt-10 md:pl-[8.33%]">
          <Prose html={html} />
          <nav aria-label="Другие документы" className="mt-14 flex max-w-[64ch] flex-wrap gap-x-6 gap-y-2 border-t border-ink/15 pt-6 text-[15px]">
            {DOCS.filter((x) => x.slug !== d.slug).map((x) => (
              <Link key={x.slug} href={`/dokumenty/${x.slug}/`} className="text-ink-2 underline-offset-4 hover:text-ink hover:underline">
                {x.short}
              </Link>
            ))}
          </nav>
        </div>
      </Wrap>
    </Shell>
  );
}
