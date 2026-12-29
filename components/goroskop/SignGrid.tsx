"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Glyph from "./Glyph";
import Rating from "./Rating";
import { EL_BG, EL_OF } from "./elements";
import type { SignSlug } from "./data";

type Item = { slug: SignSlug; name: string; dates: string };
type Today = { sign: SignSlug; headline: string; ratings: { general: number } };
type Resp = { date: string; phase_name: string; moon_sign: string; signs: Today[] };

const fmtDate = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("ru-RU", { day: "numeric", month: "long" });

export default function SignGrid({ items }: { items: Item[] }) {
  const [data, setData] = useState<Resp | null>(null);
  useEffect(() => {
    fetch("/api/horoscope/today")
      .then((r) => (r.ok ? r.json() : null))
      .then(setData)
      .catch(() => {});
  }, []);
  const by = new Map(data?.signs.map((s) => [s.sign, s]));
  return (
    <>
      <p className="mb-6 min-h-[24px] text-[16px] text-ink-2">
        {data ? `${fmtDate(data.date)}: Луна в знаке ${data.moon_sign}, ${data.phase_name}` : ""}
      </p>
      <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((s) => {
          const t = by.get(s.slug);
          return (
            <li key={s.slug}>
              <Link
                href={`/goroskop/${s.slug}/`}
                className={`group flex h-full min-h-[220px] flex-col p-6 transition-colors duration-150 hover:bg-ink hover:text-bg ${EL_BG[EL_OF[s.slug]]}`}
              >
                <Glyph slug={s.slug} className="size-14" stroke={1.6} />
                <div className="mt-auto pt-6">
                  <div className="font-display text-[22px] leading-tight font-medium">{s.name}</div>
                  <div className="mt-1 text-[14px] opacity-80">{s.dates}</div>
                  <p className="mt-3 min-h-[42px] text-[14px] leading-[1.5] opacity-90">{t ? t.headline : " "}</p>
                  <div className="mt-3 h-2">{t && <Rating value={t.ratings.general} label="Общая оценка дня" />}</div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
