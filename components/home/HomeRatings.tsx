"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

type Sum = { avg: number; count: number };
const ITEMS = [
  { target: "natalnaya-karta", href: "/natalnaya-karta/", label: "Натальная карта" },
  { target: "taro/karta-dnya", href: "/taro/karta-dnya/", label: "Карта дня" },
  { target: "luna", href: "/luna/", label: "Лунный календарь" },
];
const votes = (n: number) => {
  const a = n % 10, b = n % 100;
  return `${n.toLocaleString("ru-RU")} ${a === 1 && b !== 11 ? "оценка" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "оценки" : "оценок"}`;
};
function pie(v: number) {
  const a = (Math.min(4.999, Math.max(0, v)) / 5) * 360, t = (a * Math.PI) / 180;
  return `M0 0L0 -26A26 26 0 ${a > 180 ? 1 : 0} 1 ${(26 * Math.sin(t)).toFixed(2)} ${(-26 * Math.cos(t)).toFixed(2)}Z`;
}

/** Real reader ratings of three tools: the filled share of the disc is the average out of five. */
export default function HomeRatings() {
  const [data, setData] = useState<Record<string, Sum | null>>({});
  useEffect(() => {
    let live = true;
    ITEMS.forEach((it) =>
      fetch(`/api/community/rating?target=${encodeURIComponent(it.target)}`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
        .then((s: Sum | null) => live && setData((d) => ({ ...d, [it.target]: s && typeof s.count === "number" ? s : null }))),
    );
    return () => {
      live = false;
    };
  }, []);

  return (
    <ul className="grid gap-1 sm:grid-cols-3">
      {ITEMS.map((it) => {
        const s = data[it.target];
        const has = !!s && s.count > 0;
        return (
          <li key={it.target}>
            <Link href={it.href} className="flex h-full min-h-[104px] items-center gap-4 bg-bg p-5 transition-colors duration-150 hover:bg-card">
              <svg viewBox="-28 -28 56 56" className="size-14 flex-none" aria-hidden>
                <circle r="26" fill="var(--text)" />
                {has && <path d={pie(s.avg)} fill="var(--ochre)" />}
              </svg>
              <span>
                <b className="block font-display text-[22px] leading-[1.1] font-medium">{has ? `${s.avg.toFixed(1).replace(".", ",")} из 5` : it.label}</b>
                <span className="mt-1 block text-[14px] leading-[1.4] text-ink-2">{has ? `${it.label} · ${votes(s.count)}` : "Оценок пока нет. Поставьте первую"}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
