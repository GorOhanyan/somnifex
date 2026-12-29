import { redirect } from "next/navigation";
import { ruLetters } from "@/lib/dreams";
export default function Page() {
  const l = ruLetters()[0];
  redirect(l ? `/alphabet/${encodeURIComponent(l.letter)}/` : "/");
}
