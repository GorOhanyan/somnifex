import type { Metadata } from "next";
import Shell from "@/components/Shell";
import AdminView from "@/components/community/AdminView";
import { allDecks, getDeck } from "@/components/decks/data";

// Always fresh: deck scans change from this page.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Админка", description: "Модерация, пользователи, вход и ИИ.", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Shell lang="ru">
      <div className="mx-auto w-full max-w-[1320px] px-4 pt-6 pb-28 sm:px-6 md:pt-10 md:pb-20">
        <h1 className="font-display mb-6 text-[clamp(28px,3vw,40px)] leading-tight font-medium">Админка</h1>
        <AdminView
          decks={allDecks().map((b) => {
            const d = getDeck(b.slug, b.family)!;
            return { slug: d.slug, name: d.name, family: d.family, cards: d.cards.map((c) => ({ slug: c.slug, name: c.name, image: c.image ?? null })) };
          })}
        />
      </div>
    </Shell>
  );
}
