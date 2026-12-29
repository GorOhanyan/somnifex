import { FamilyIndex, familyMeta } from "@/components/decks/pages";
export const revalidate = 60;

export const metadata = familyMeta("oracle");

export default function Page() {
  return <FamilyIndex family="oracle" />;
}
