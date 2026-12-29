"use client";
import { MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type City = { id: number; name: string; country: string; region: string };

const label = (c: City) => [c.name, c.region, c.country].filter(Boolean).join(", ");

export default function CityField({
  value,
  onSelect,
}: {
  value: { id: number; label: string } | null;
  onSelect: (c: { id: number; label: string } | null) => void;
}) {
  const [q, setQ] = useState(value?.label ?? "");
  const [items, setItems] = useState<City[]>([]);
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState(-1);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    setQ(value?.label ?? "");
  }, [value?.id, value?.label]);

  function change(v: string) {
    setQ(v);
    setCur(-1);
    if (value) onSelect(null);
    if (timer.current) clearTimeout(timer.current);
    if (v.trim().length < 2) {
      setItems([]);
      return;
    }
    setOpen(true);
    timer.current = setTimeout(async () => {
      const n = ++seq.current;
      setBusy(true);
      try {
        const r = await fetch(`/api/natal/cities?q=${encodeURIComponent(v.trim())}`);
        const j = await r.json();
        if (n === seq.current) setItems(j.items ?? []);
      } catch {
        if (n === seq.current) setItems([]);
      } finally {
        if (n === seq.current) setBusy(false);
      }
    }, 180);
  }

  function pick(c: City) {
    onSelect({ id: c.id, label: label(c) });
    setQ(label(c));
    setOpen(false);
  }

  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <label className="flex h-13 items-center gap-3 rounded-2xl border-2 border-ink bg-card px-4 transition-shadow duration-150 focus-within:shadow-[0_0_0_4px_var(--ochre)]">
        <MapPin className="size-[18px] shrink-0 text-ink-3" strokeWidth={2} />
        <input
          value={q}
          onChange={(e) => change(e.target.value)}
          onFocus={() => items.length > 0 && !value && setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setCur((c) => Math.min(c + 1, items.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setCur((c) => Math.max(c - 1, 0));
            } else if (e.key === "Enter" && open && items.length > 0) {
              e.preventDefault();
              pick(items[cur >= 0 ? cur : 0]);
            } else if (e.key === "Escape") setOpen(false);
          }}
          role="combobox"
          aria-expanded={open}
          aria-controls="city-list"
          aria-label="Город рождения"
          placeholder="Начните вводить город"
          autoComplete="off"
          className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-3"
        />
      </label>
      {open && (
        <ul id="city-list" role="listbox" className="rise absolute z-20 mt-2 max-h-72 w-full overflow-auto rounded-3xl border-2 border-ink bg-card p-2">
          {items.length === 0 ? (
            <li className="flex h-10 items-center px-3 text-[14px] text-ink-3">{busy ? "Ищем" : "Ничего не найдено"}</li>
          ) : (
            items.map((c, i) => (
              <li key={c.id} role="option" aria-selected={i === cur}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(c)}
                  className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl px-3 py-1.5 text-left text-[15px] transition-colors duration-150 ${i === cur ? "bg-raised text-ink" : value?.id === c.id ? "bg-ink text-bg" : "text-ink hover:bg-raised"}`}
                >
                  <span className="truncate">{c.name}</span>
                  <span className="truncate text-[13px] text-ink-3">{[c.region, c.country].filter(Boolean).join(", ")}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
