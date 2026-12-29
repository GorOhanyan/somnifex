"use client";
import { useMemo, useState } from "react";
import { importantYears } from "./numerology";
import { input } from "@/components/ui";

export default function DatesCalc() {
  const [v, setV] = useState("");
  const year = Number(v);
  const ok = /^\d{4}$/.test(v) && year >= 1850 && year <= 2100;
  const rows = useMemo(() => (ok ? importantYears(year, 8).map((r) => r.next) : []), [ok, year]);
  const now = new Date().getFullYear();
  const nextIdx = rows.findIndex((y) => y >= now);
  return (
    <div>
      <label htmlFor="byear" className="block text-[15px] font-medium text-ink">Год рождения</label>
      <input
        id="byear"
        inputMode="numeric"
        maxLength={4}
        value={v}
        onChange={(e) => setV(e.target.value.replace(/\D/g, ""))}
        placeholder="1952"
        className={`${input} mt-2 max-w-[220px] text-[20px] tabular-nums`}
      />
      {v.length === 4 && !ok && <p className="mt-3 text-[15px] text-candle">Введите год между 1850 и 2100.</p>}
      <div aria-live="polite">
        {ok ? (
          <ol className="rise mt-8 grid grid-cols-2 gap-1 sm:grid-cols-4">
            {rows.map((y, i) => {
              const hot = i === nextIdx;
              const past = y < now;
              return (
                <li key={y} className={`flex min-h-32 flex-col justify-between p-4 ${hot ? "bg-candle text-on-accent" : past ? "bg-raised text-ink-2" : "bg-ink text-bg"}`}>
                  <span className="text-[14px]">{i + 1}-е событие</span>
                  <span className="font-display text-[clamp(26px,3vw,36px)] leading-none tabular-nums">{y}</span>
                </li>
              );
            })}
          </ol>
        ) : (
          v.length < 4 && <p className="mt-6 max-w-[48ch] text-[16px] text-ink-2">Введите четыре цифры. Восемь ближайших важных годов появятся здесь.</p>
        )}
      </div>
    </div>
  );
}
