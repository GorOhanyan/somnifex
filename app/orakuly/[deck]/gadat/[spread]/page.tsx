import { ReadPage, readMeta, readParams } from "@/components/decks/pages";

type P = { params: Promise<{ deck: string; spread: string }> };
export const dynamicParams = false;
// Scans uploaded in the admin panel appear within a minute.
export const revalidate = 60;
export const generateStaticParams = () => readParams("oracle");
export async function generateMetadata({ params }: P) {
  const p = await params;
  return readMeta("oracle", p.deck, p.spread);
}

export default async function Page({ params }: P) {
  const p = await params;
  return <ReadPage family="oracle" deck={p.deck} spread={p.spread} />;
}
