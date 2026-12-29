"use client";
import { useEffect, useState } from "react";
import { DayDetail } from "./DayDetail";
import { CitySelect, MonthNav, Notice, Skeleton } from "./controls";
import { MoonPhase } from "./MoonPhase";
import { RatingMark } from "./RatingMark";
import { WEEKDAYS, placeQuery, todayIn, useApi, useCity, type ContentData, type MonthData } from "./api";

export function useMonth() {
  const { city, setCity } = useCity();
  const [ym, setYm] = useState<[number, number] | null>(null);
  useEffect(() => {
    const t = todayIn(city.tz);
    setYm((v) => v ?? [Number(t.slice(0, 4)), Number(t.slice(5, 7))]);
  }, [city.tz]);
  const month = useApi<MonthData>(ym ? `/api/moon/month?year=${ym[0]}&month=${ym[1]}&${placeQuery(city)}` : null);
  return { city, setCity, ym, setYm, month, today: todayIn(city.tz) };
}

export function MonthBar({ m }: { m: ReturnType<typeof useMonth> }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      {m.ym ? <MonthNav year={m.ym[0]} month={m.ym[1]} onChange={(y, mo) => m.setYm([y, mo])} /> : <div className="h-10" />}
      <CitySelect city={m.city} onChange={m.setCity} />
    </div>
  );
}

export function CalendarView() {
  const m = useMonth();
  const content = useApi<ContentData>("/api/moon/days");
  const [sel, setSel] = useState<string | null>(null);
  const data = m.month.data;
  const selected = data?.days.find((d) => d.date === (sel ?? m.today)) ?? null;
  const blanks = data ? data.first_weekday : 0;
  return (
    <>
      <div className="mt-8">
        <MonthBar m={m} />
      </div>
      <div className="mt-6">
        {m.month.error && <Notice>{m.month.error}</Notice>}
        {(m.month.loading || !data) && !m.month.error && <Skeleton h={520} />}
        {data && (
          <>
            <div className="grid grid-cols-7 gap-1">
              {WEEKDAYS.map((w) => (
                <div key={w} className="px-1 pb-1 text-center text-[14px] font-medium text-ink-3 sm:px-3 sm:text-left">
                  {w}
                </div>
              ))}
              {Array.from({ length: blanks }).map((_, i) => (
                <div key={`b${i}`} />
              ))}
              {data.days.map((d) => {
                const isToday = d.date === m.today;
                const on = selected?.date === d.date;
                const special = d.events.map((e) => e.key).filter((k) => k === "new" || k === "full");
                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => setSel(d.date)}
                    aria-pressed={on}
                    aria-label={`${Number(d.date.slice(8))}, ${d.phase.name}, ${d.lunar_day}-й лунный день, Луна в знаке ${d.sign.name}`}
                    className={`flex min-h-[68px] flex-col items-center gap-1.5 rounded-xl p-1.5 text-left transition-colors duration-150 sm:min-h-[112px] sm:items-start sm:rounded-2xl sm:p-3 ${on ? "bg-lapis text-bg" : "bg-card hover:bg-raised"} ${isToday ? "outline-2 -outline-offset-2 outline-ink" : ""}`}
                  >
                    <span className="flex w-full flex-col items-center gap-1 sm:flex-row sm:justify-between">
                      <span className={`rounded-full px-1.5 text-[15px] font-medium tabular-nums ${isToday ? "bg-candle text-on-accent" : ""}`}>{Number(d.date.slice(8))}</span>
                      <MoonPhase fraction={d.phase.fraction} size={26} light={on ? "var(--paper)" : "var(--ochre)"} dark={on ? "var(--text)" : "var(--text)"} />
                    </span>
                    <span className={`hidden text-[13px] sm:block ${on ? "text-[#D5DBF2]" : "text-ink-2"}`}>{d.lunar_day}-й день, {d.sign.name}</span>
                    <span className="mt-auto hidden w-full flex-wrap gap-x-2 text-[13px] sm:flex">
                      {special.length > 0 && <span className="font-medium">{special[0] === "new" ? "новолуние" : "полнолуние"}</span>}
                      {d.eclipses.length > 0 && <span className="font-medium">затмение</span>}
                      {d.void_of_course.length > 0 && <span title="Есть интервал Луны без курса" className={on ? "text-[#D5DBF2]" : "text-ink-3"}>без курса</span>}
                    </span>
                    {(special.length > 0 || d.eclipses.length > 0) && <span className={`size-1.5 rounded-full sm:hidden ${on ? "bg-ochre" : "bg-candle"}`} aria-hidden />}
                  </button>
                );
              })}
            </div>
            <p className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-[14px] text-ink-3">
              <span>Точка в клетке — новолуние, полнолуние или затмение</span>
              <span>«без курса» — в этот день есть интервал без курса</span>
              <span className="inline-flex items-center gap-2">
                <RatingMark rating="good" /> оценки стрижки и сада в карточке дня
              </span>
            </p>
            {selected && (
              <div className="mt-12 rounded-3xl border-2 border-ink bg-card p-5 sm:p-8">
                <h2 className="mb-4 font-display text-[clamp(22px,2.4vw,30px)] font-medium">
                  {Number(selected.date.slice(8))} {["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"][Number(selected.date.slice(5, 7)) - 1]}, {WEEKDAYS[selected.weekday].toLowerCase()}
                </h2>
                <DayDetail day={selected} content={content.data} />
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
