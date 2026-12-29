import type { Metadata } from "next";
import Link from "next/link";
import { btnPrimary } from "@/components/ui";

export const metadata: Metadata = { title: "Нет соединения", robots: { index: false } };

export default function Offline() {
  return (
    <main className="mx-auto flex min-h-[80vh] max-w-[560px] flex-col items-start justify-center gap-6 px-6">
      <svg viewBox="0 0 100 100" className="size-24" aria-hidden>
        <circle cx="50" cy="50" r="50" fill="var(--text)" />
        <path d="M50 0 A50 50 0 0 1 50 100 A20 50 0 0 0 50 0Z" fill="var(--ochre)" />
      </svg>
      <h1 className="font-display text-[32px] leading-[1.1] font-medium">Нет соединения</h1>
      <p className="text-[18px] leading-[1.5] text-ink-2">Страницы, которые вы уже открывали, доступны и без интернета. Новые загрузятся, когда сеть вернётся.</p>
      <Link href="/" className={btnPrimary}>На главную</Link>
    </main>
  );
}
