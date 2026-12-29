import { DeckPage, deckMeta, deckParams } from "@/components/decks/pages";

type P = { params: Promise<{ deck: string }> };
export const dynamicParams = false;
// Scans uploaded in the admin panel appear within a minute.
export const revalidate = 60;
export const generateStaticParams = () => deckParams("tarot");
export const generateMetadata = async ({ params }: P) => deckMeta("tarot", (await params).deck);

export default async function Page({ params }: P) {
  return <DeckPage family="tarot" slug={(await params).deck} />;
}
