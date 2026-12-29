import { FamilyIndex, familyMeta } from "@/components/decks/pages";
export const revalidate = 60;

export const metadata = familyMeta("tarot");

export default function Page() {
  return <FamilyIndex family="tarot" />;
}
