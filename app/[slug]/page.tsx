import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EntryPage } from "@/components/pages";
import { allEntries, getEntry, getRu } from "@/lib/dreams";

export const dynamicParams = false;
export const generateStaticParams = () => allEntries().map((e) => ({ slug: e.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const e = getEntry(slug);
  if (!e) return {};
  const tr = getRu(slug);
  const name = tr?.title ?? e.title;
  return {
    title: tr ? `${name} — к чему снится` : name,
    description: tr ? `К чему снится ${name.toLowerCase()}: толкование по армянскому соннику с современными пояснениями.` : undefined,
    robots: tr ? undefined : { index: false },
    alternates: { canonical: `/${slug}/` },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!getEntry(slug)) notFound();
  return <EntryPage lang="ru" slug={slug} />;
}
