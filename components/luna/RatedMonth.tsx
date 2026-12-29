"use client";
import { useState } from "react";
import { MonthBar, useMonth } from "./CalendarView";
import { Notice, Skeleton } from "./controls";
import { MoonPhase } from "./MoonPhase";
import { chip, chipOn } from "@/components/ui";
import { RatingMark } from "./RatingMark";
import { MONTHS_GEN, WEEKDAYS, type DayData, type Rating } from "./api";

type Kind = "haircut" | "garden";

const FILTERS: { v: "all" | Rating; t: string }[] = [
  { v: "all", t: "Все дни" },
  { v: "good", t: "Благоприятные" },
  { v: "bad", t: "Неблагоприятные" },
];

/** Таблица месяца с оценкой дня для стрижки или для сада. */
export function RatedMonth({ kind }: { kind: Kind }) {
  const m = useMonth();
  const [f, setF] = useState<"all" | Rating>("all");
  const days = (m.month.data?.days ?? []).filter((d) => f === "all" || d[kind].rating === f);
  const why = (d: DayData) =>
    kind === "haircut" ? [d.haircut.effect, ...d.haircut.reasons.slice(0, 2)] : [...d.garden.tips.slice(0, 2), ...d.garden.avoid.slice(0, 1)];
  return (
    <>
      <div className="mt-8">
        <MonthBar m={m} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Фильтр дней">
        {FILTERS.map((x) => (
          <button key={x.v} type="button" aria-pressed={f === x.v} onClick={() => setF(x.v)} className={f === x.v ? chipOn : chip}>
            {x.t}
          </button>
        ))}
      </div>
      <div className="mt-6">
        {m.month.error && <Notice>{m.month.error}</Notice>}
        {m.month.loading && <Skeleton h={384} />}
        {m.month.data && days.length === 0 && <Notice>Подходящих дней в этом месяце нет</Notice>}
        {days.length > 0 && (
          <ul className="grid gap-1">
            {days.map((d) => {
              const isToday = d.date === m.today;
              return (
                <li key={d.date} className={`grid gap-x-6 gap-y-1 rounded-2xl px-5 py-4 sm:grid-cols-[11rem_12rem_1fr] ${isToday ? "bg-ochre" : "bg-card"}`}>
                  <div className="flex items-center gap-3">
                    <MoonPhase fraction={d.phase.fraction} size={28} />
                    <span className="text-[15px] tabular-nums">
                      {Number(d.date.slice(8))} {MONTHS_GEN[Number(d.date.slice(5, 7)) - 1]}
                      <span className="ml-1.5 text-ink-3">{WEEKDAYS[d.weekday].toLowerCase()}</span>
                    </span>
                  </div>
                  <div className="flex items-center text-[15px]">
                    <RatingMark rating={d[kind].rating} text />
                  </div>
                  <div className="text-[15px] text-ink-2">
                    <span className="text-ink-3">
                      {d.lunar_day}-й день, Луна в знаке {d.sign.name}
                      {d.void_of_course.length > 0 ? ", есть интервал без курса" : ""}
                    </span>
                    <ul className="mt-0.5 space-y-0.5">
                      {why(d).map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
