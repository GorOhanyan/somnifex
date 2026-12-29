"use client";
import Link from "next/link";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

type Row = [string, string, string];
const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/^երազահան\s*/, "");

export default function SearchBox({ lang, placeholder, hint }: { lang: "hy" | "ru"; placeholder: string; hint?: string }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const data = useRef<Row[] | null>(null);
  const [hits, setHits] = useState<Row[]>([]);
  const pre = "";
  const [hi, setHi] = useState(0);
  const router = useRouter();
  const onKey = (e: React.KeyboardEvent) => {
    if (!open || !hits.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(hits.length - 1, h + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
    if (e.key === "Enter") { e.preventDefault(); const r = hits[hi]; if (r) { setOpen(false); router.push(`${pre}/${r[0]}/`); } }
    if (e.key === "Escape") setOpen(false);
  };

  async function ensure() {
    if (!data.current) data.current = await fetch("/api/search").then((r) => r.json());
  }
  async function onChange(v: string) {
    setQ(v);
    setHi(0);
    setOpen(true);
    await ensure();
    const n = norm(v.trim());
    if (n.length < 2) return setHits([]);
    const label = (r: Row) => (lang === "ru" && r[2] ? r[2] : r[1]);
    const rows = data.current!;
    const starts = rows.filter((r) => norm(label(r)).startsWith(n));
    const inc = rows.filter((r) => !starts.includes(r) && (norm(label(r)).includes(n) || norm(r[1]).includes(n)));
    setHits([...starts, ...inc].slice(0, 8));
  }
  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <label className="flex h-13 items-center gap-3 rounded-2xl border-2 border-ink bg-card px-4 focus-within:shadow-[0_0_0_4px_var(--ochre)]">
        <Search className="size-[18px] shrink-0 text-ink" strokeWidth={2} />
        <input
          value={q}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKey}
          role="combobox"
          aria-expanded={open && hits.length > 0}
          aria-controls="search-list"
          autoComplete="off"
          onFocus={() => {
            ensure();
            setOpen(true);
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-3"
        />
        {hint && !q && <span className="hidden text-[15px] text-ink-3 md:block">{hint}</span>}
      </label>
      {open && hits.length > 0 && (
        <ul id="search-list" role="listbox" className="rise absolute z-20 mt-2 flex w-full flex-col gap-1 rounded-3xl border-2 border-ink bg-card p-3">
          {hits.map((r, i) => (
            <li key={r[0]} role="option" aria-selected={i === hi}>
              <Link
                href={`${pre}/${r[0]}/`}
                onMouseEnter={() => setHi(i)}
                className={`flex min-h-11 items-center rounded-2xl px-3 text-[16px] text-ink transition-colors duration-100 ${i === hi ? "bg-raised" : ""}`}
              >
                <span className="truncate">{lang === "ru" && r[2] ? r[2] : r[1]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
