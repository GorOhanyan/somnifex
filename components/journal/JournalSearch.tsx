"use client";
import Link from "next/link";
import { Search } from "lucide-react";
import { useState } from "react";

type Hit = { title: string; rubric: string; rubric_title: string; slug: string };

export default function JournalSearch() {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [failed, setFailed] = useState(false);

  async function onChange(v: string) {
    setQ(v);
    if (v.trim().length < 2) {
      setHits(null);
      return;
    }
    try {
      const r = await fetch(`/api/sections/journal/search?q=${encodeURIComponent(v.trim())}`);
      if (!r.ok) throw new Error();
      setHits((await r.json()).hits);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="relative">
      <label className="flex items-center gap-3 rounded-full border-2 border-ink bg-card py-1 pr-1 pl-6 focus-within:shadow-[0_0_0_4px_var(--ochre)]">
        <input
          value={q}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Найти статью по названию"
          aria-label="Поиск по журналу"
          className="h-12 min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-ink-3"
        />
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-candle text-on-accent">
          <Search className="size-5" strokeWidth={2} />
        </span>
      </label>
      {failed && <p className="mt-3 text-sm text-ink-2">Поиск сейчас недоступен. Попробуйте позже.</p>}
      {hits && !failed && (
        <ul className="absolute inset-x-0 top-[calc(100%+8px)] z-20 max-h-[60vh] overflow-auto rounded-3xl border-2 border-ink bg-card p-2">
          {hits.length === 0 && <li className="px-3 py-3 text-[15px] text-ink-2">Ничего не найдено</li>}
          {hits.map((h) => (
            <li key={h.rubric + h.slug}>
              <Link href={`/zhurnal/${h.rubric}/${h.slug}/`} className="flex min-h-11 items-baseline justify-between gap-4 rounded-2xl px-3 py-2.5 text-[16px] text-ink transition-colors duration-150 hover:bg-raised focus:bg-raised">
                <span className="font-medium">{h.title}</span>
                <span className="shrink-0 text-sm text-ink-2">{h.rubric_title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
