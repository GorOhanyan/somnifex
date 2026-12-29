"use client";
import Link from "next/link";
import { Loader2, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { chip, chipOn } from "@/components/ui";

export type NameRow = [slug: string, name: string, hy: string, gender: "m" | "f", letter: string];
const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е");

export default function NameIndex({ rows, letters }: { rows: NameRow[]; letters: string[] }) {
  const [q, setQ] = useState("");
  const [applied, setApplied] = useState("");
  const [look, setLook] = useState<{ state: "idle" | "busy" | "msg"; text?: string }>({ state: "idle" });
  const router = useRouter();
  const [g, setG] = useState<"" | "m" | "f">("");
  const [l, setL] = useState("");

  const list = useMemo(() => {
    const n = norm(applied.trim());
    return rows.filter((r) => (!g || r[3] === g) && (!l || r[4] === l) && (!n || norm(r[1]).includes(n) || r[2].toLowerCase().includes(n)));
  }, [rows, applied, g, l]);

  /** Search runs on the button or Enter only. A miss asks the server, which may add the name. */
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = q.trim();
    setApplied(v);
    setLook({ state: "idle" });
    if (!v) return;
    const n = norm(v);
    const exact = rows.find((r) => norm(r[1].split("(")[0].trim()) === n);
    if (exact) return router.push(`/imena/${exact[0]}/`);
    if (rows.some((r) => norm(r[1]).includes(n))) return;
    setLook({ state: "busy" });
    try {
      const res = await fetch("/api/names/lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: v }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && (d.status === "found" || d.status === "created")) {
        router.push(`/imena/${d.slug}/`);
        return;
      }
      setLook({ state: "msg", text: res.status === 503 || !d.message ? `Имени «${v}» пока нет в справочнике` : d.message });
    } catch {
      setLook({ state: "msg", text: "Не получилось проверить имя. Попробуйте ещё раз" });
    }
  }

  const letterBtn = (on: boolean) =>
    `grid size-11 place-items-center rounded-full text-[16px] font-semibold transition-colors duration-150 ${on ? "bg-ink text-bg" : "hover:bg-ink hover:text-bg"}`;

  return (
    <div>
      <form onSubmit={submit} role="search" className="flex max-w-[760px] items-center gap-3 rounded-full border-2 border-ink bg-card py-1 pr-1 pl-6 focus-within:shadow-[0_0_0_4px_var(--ochre)]">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          enterKeyHint="search"
          maxLength={40}
          placeholder="Найти имя"
          aria-label="Поиск имени"
          className="h-12 min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-ink-3"
        />
        <button type="submit" aria-label="Найти" disabled={look.state === "busy"} className="grid size-12 shrink-0 place-items-center rounded-full bg-candle text-on-accent transition-colors duration-150 hover:bg-candle-deep">
          {look.state === "busy" ? <Loader2 className="size-5 animate-spin" strokeWidth={2} /> : <Search className="size-5" strokeWidth={2} />}
        </button>
      </form>
      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Пол">
        <button type="button" className={g === "" ? chipOn : chip} onClick={() => setG("")}>Все</button>
        <button type="button" className={g === "m" ? chipOn : chip} onClick={() => setG("m")}>Мужские</button>
        <button type="button" className={g === "f" ? chipOn : chip} onClick={() => setG("f")}>Женские</button>
      </div>
      <div className="mt-4 flex flex-wrap gap-1" role="group" aria-label="Первая буква">
        <button type="button" className={`${l === "" ? chipOn : chip} mr-2`} onClick={() => setL("")}>Все буквы</button>
        {letters.map((x) => (
          <button key={x} type="button" aria-pressed={l === x} className={letterBtn(l === x)} onClick={() => setL(l === x ? "" : x)}>
            {x}
          </button>
        ))}
      </div>
      <p className="mt-8 text-[15px] text-ink-2 tabular-nums" aria-live="polite">Найдено: {list.length}</p>
      {look.state === "busy" && <p className="mt-3 max-w-[56ch] text-[17px] text-ink-2">Имени нет в справочнике. Проверяем его и готовим описание, это займёт до минуты…</p>}
      {look.state === "msg" && <p className="mt-3 max-w-[56ch] text-[17px] text-ink-2">{look.text}</p>}
      {list.length === 0 && look.state === "idle" && <p className="mt-3 max-w-[56ch] text-[17px] text-ink-2">Ничего не нашлось. Снимите фильтры или впишите имя целиком и нажмите поиск.</p>}
      <ul className="mt-3 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
        {list.slice(0, 300).map((r) => (
          <li key={r[0]}>
            <Link href={`/imena/${r[0]}/`} className="group flex min-h-14 items-center gap-3 bg-raised px-4 py-2 transition-colors duration-150 hover:bg-ink hover:text-bg">
              <span aria-hidden className={`size-3 shrink-0 rounded-full ${r[3] === "m" ? "bg-lapis" : "bg-candle"}`} />
              <span className="font-medium">{r[1]}</span>
            </Link>
          </li>
        ))}
      </ul>
      {list.length > 300 && <p className="mt-4 text-[15px] text-ink-2">Показаны первые 300. Уточните поиск или выберите букву.</p>}
    </div>
  );
}
