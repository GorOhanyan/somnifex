import { CardPage, cardMeta, cardParams } from "@/components/decks/pages";

type P = { params: Promise<{ deck: string; card: string }> };
export const dynamicParams = false;
// Scans uploaded in the admin panel appear within a minute.
export const revalidate = 60;
export const generateStaticParams = () => cardParams("oracle");
export async function generateMetadata({ params }: P) {
  const p = await params;
  return cardMeta("oracle", p.deck, p.card);
}

export default async function Page({ params }: P) {
  const p = await params;
  return <CardPage family="oracle" deck={p.deck} card={p.card} />;
}
