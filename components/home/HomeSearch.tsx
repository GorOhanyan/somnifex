"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { stirField } from "./ParticleMoon";

type Row = [string, string, string];
const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е").trim();

/**
 * Dream search of the home page. Suggests entries of the sonnik; Enter opens the best match,
 * or sends the whole dream to the interpreter when nothing matches. On phones the bar is pinned above the tab bar.
 */
export default function HomeSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [hits, setHits] = useState<Row[]>([]);
  const [cur, setCur] = useState(-1);
  const data = useRef<Row[] | null>(null);
  const loading = useRef<Promise<void> | null>(null);
  const box = useRef<HTMLFormElement>(null);

  const ensure = () =>
    (loading.current ??= fetch("/api/search")
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: Row[]) => {
        data.current = Array.isArray(rows) ? rows.filter((r) => r[2]) : [];
      })
      .catch(() => {
        data.current = [];
        loading.current = null;
      }));

  function find(v: string): Row[] {
    const n = norm(v);
    const rows = data.current;
    if (!rows || n.length < 2) return [];
    const starts = rows.filter((r) => norm(r[2]).startsWith(n)).sort((a, b) => a[2].length - b[2].length);
    const inc = starts.length >= 6 ? [] : rows.filter((r) => !norm(r[2]).startsWith(n) && norm(r[2]).includes(n));
    return [...starts, ...inc].slice(0, 6);
  }
  async function onChange(v: string) {
    setQ(v);
    setOpen(true);
    setCur(-1);
    const r = box.current?.getBoundingClientRect();
    if (r) stirField(r.left + r.width / 2, r.top + r.height / 2);
    await ensure();
    setHits(find(v));
  }
  const ask = (v: string) => `/agent/?send=1&q=${encodeURIComponent(v.trim())}`;
  function submit() {
    const v = q.trim();
    if (!v) return;
    const pick = cur >= 0 && cur < hits.length ? hits[cur] : cur === hits.length ? null : find(v).find((r) => norm(r[2]) === norm(v)) ?? null;
    router.push(pick ? `/${pick[0]}/` : hits.length && cur < 0 && v.split(/\s+/).length === 1 ? `/${hits[0][0]}/` : ask(v));
  }
  const show = open && q.trim().length >= 2;
  const rows = hits.length + 1;

  return (
    <form
      ref={box}
      role="search"
      data-pinned-search
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      className="relative mt-8 max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(62px+env(safe-area-inset-bottom))] max-md:z-30 max-md:mt-0 max-md:border-t-2 max-md:border-ink max-md:bg-bg max-md:px-3 max-md:py-2"
    >
      <label htmlFor="home-q" className="sr-only">
        Что вам приснилось
      </label>
      <div className="flex items-center gap-2 rounded-full border-2 border-ink bg-card py-1 pr-1 pl-5 transition-shadow duration-150 focus-within:shadow-[0_0_0_4px_var(--ochre)] max-md:py-0.5 max-md:pr-0.5">
        <input
          id="home-q"
          type="search"
          enterKeyHint="search"
          value={q}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => {
            ensure();
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
            else if (e.key === "ArrowDown" && show) {
              e.preventDefault();
              setCur((c) => (c + 1) % rows);
            } else if (e.key === "ArrowUp" && show) {
              e.preventDefault();
              setCur((c) => (c <= 0 ? rows - 1 : c - 1));
            }
          }}
          placeholder="Что вам приснилось?"
          role="combobox"
          aria-expanded={show}
          aria-controls="home-sug"
          className="h-12 min-w-0 flex-1 bg-transparent text-[18px] text-ink !outline-none placeholder:text-ink-2 max-md:h-11 max-md:text-[16px] [&::-webkit-search-cancel-button]:hidden"
        />
        <button type="submit" aria-label="Найти в соннике" className="flex size-12 flex-none items-center justify-center rounded-full bg-candle text-on-accent transition-colors duration-150 hover:bg-candle-deep max-md:size-11">
          <Search className="size-5" strokeWidth={2.5} />
        </button>
      </div>
      {show && (
        <ul id="home-sug" role="listbox" aria-label="Подсказки" className="absolute inset-x-0 top-[calc(100%+8px)] z-20 overflow-hidden rounded-3xl border-2 border-ink bg-card p-2 max-md:inset-x-3 max-md:top-auto max-md:bottom-[calc(100%+8px)]">
          {hits.map((r, i) => (
            <li key={r[0]} role="option" aria-selected={i === cur}>
              <Link href={`/${r[0]}/`} className={`flex min-h-11 items-center rounded-2xl px-3 text-[16px] font-semibold transition-colors duration-150 hover:bg-raised ${i === cur ? "bg-raised" : ""}`}>
                <span className="truncate">{r[2]}</span>
              </Link>
            </li>
          ))}
          <li role="option" aria-selected={cur === hits.length}>
            <Link href={ask(q)} className={`flex min-h-11 items-center gap-2.5 rounded-2xl px-3 text-[15px] text-ink-2 transition-colors duration-150 hover:bg-raised ${cur === hits.length ? "bg-raised" : ""}`}>
              <Sparkles className="size-[18px] flex-none text-candle" strokeWidth={2} />
              <span className="truncate">Истолковать сон целиком: «{q.trim()}»</span>
            </Link>
          </li>
        </ul>
      )}
    </form>
  );
}
