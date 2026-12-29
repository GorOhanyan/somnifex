import { notFound } from "next/navigation";
import { ListPage } from "@/components/pages";
import { ruLetters } from "@/lib/dreams";

export const dynamicParams = false;
export const generateStaticParams = () => {
  const l = ruLetters();
  return l.length ? l.map((x) => ({ letter: x.letter })) : [{ letter: "А" }];
};

export default async function Page({ params }: { params: Promise<{ letter: string }> }) {
  const letter = decodeURIComponent((await params).letter);
  const l = ruLetters().find((x) => x.letter === letter);
  if (!l) notFound();
  return <ListPage lang="ru" title={`Сонник на букву «${l.letter}»`} slugs={l.slugs} active={l.letter} />;
}
