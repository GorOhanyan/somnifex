import { DeckPage, deckMeta, deckParams } from "@/components/decks/pages";

type P = { params: Promise<{ deck: string }> };
export const dynamicParams = false;
// Scans uploaded in the admin panel appear within a minute.
export const revalidate = 60;
export const generateStaticParams = () => deckParams("oracle");
export const generateMetadata = async ({ params }: P) => deckMeta("oracle", (await params).deck);

export default async function Page({ params }: P) {
  return <DeckPage family="oracle" slug={(await params).deck} />;
}
