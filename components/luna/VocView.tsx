"use client";
import { MonthBar, useMonth } from "./CalendarView";
import { Notice, Skeleton } from "./controls";
import { dmTime, fmtHours, hhmm, type Voc } from "./api";

export function VocView() {
  const m = useMonth();
  const days = m.month.data?.days ?? [];
  // интервал может попасть в несколько суток подряд: берём по началу
  const seen = new Set<string>();
  const list: Voc[] = [];
  for (const d of days) for (const v of d.void_of_course) if (!seen.has(v.start)) (seen.add(v.start), list.push(v));
  list.sort((a, b) => a.start.localeCompare(b.start));
  const now = new Date().toLocaleString("sv-SE", { timeZone: m.city.tz }).replace(" ", "T").slice(0, 16);
  const active = list.find((v) => v.start <= now && now < v.end);
  return (
    <>
      <div className="mt-8">
        <MonthBar m={m} />
      </div>
      <div className="mt-6 space-y-4">
        {m.month.error && <Notice>{m.month.error}</Notice>}
        {m.month.data && (
          <div className={`rounded-3xl p-6 text-[17px] ${active ? "bg-lapis text-bg" : "bg-raised text-ink-2"}`}>
            {active ? (
              <>
                Сейчас Луна без курса: до <span className="font-semibold text-ochre">{dmTime(active.end)}</span>, затем Луна войдёт в знак {active.next_sign}
              </>
            ) : (
              "Сейчас Луна идёт с курсом. Ниже интервалы выбранного месяца."
            )}
          </div>
        )}
        {m.month.loading && <Skeleton h={256} />}
        {m.month.data && list.length === 0 && <Notice>В этом месяце интервалов не найдено</Notice>}
        {list.length > 0 && (
          <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((v) => (
              <li key={v.start} className={`rounded-2xl p-5 ${v === active ? "bg-ochre" : "bg-card"}`}>
                <div className="font-display text-[18px] leading-snug font-medium tabular-nums">{dmTime(v.start)}</div>
                <div className="font-display text-[18px] leading-snug font-medium tabular-nums text-ink-2">до {dmTime(v.end)}</div>
                <p className="mt-3 text-[15px] text-ink-2">
                  {fmtHours(v.hours)} · {v.sign} → {v.next_sign}
                </p>
                <p className="mt-1 text-[14px] text-ink-3">{v.last_aspect ? `Последний аспект: ${v.last_aspect.aspect} к ${v.last_aspect.planet}, ${hhmm(v.last_aspect.time)}` : "Аспектов со входа в знак не было"}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
