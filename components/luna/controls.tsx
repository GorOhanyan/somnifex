"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Select } from "@/components/pickers";
import { CITIES, MONTHS, type City } from "./api";

export function CitySelect({ city, onChange, label = "Город" }: { city: City; onChange: (id: string) => void; label?: string }) {
  return <Select value={city.id} onChange={onChange} label={label} className="w-full sm:w-[240px]" options={CITIES.map((c) => ({ value: c.id, label: c.name }))} />;
}

export function MonthNav({ year, month, onChange }: { year: number; month: number; onChange: (y: number, m: number) => void }) {
  const step = (d: number) => {
    const t = year * 12 + (month - 1) + d;
    onChange(Math.floor(t / 12), (t % 12) + 1);
  };
  const btn = "flex size-11 items-center justify-center rounded-full border-2 border-ink text-ink transition-colors duration-150 hover:bg-ink hover:text-bg";
  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label="Предыдущий месяц" onClick={() => step(-1)} className={btn}>
        <ChevronLeft className="size-[18px]" strokeWidth={2} />
      </button>
      <div className="min-w-40 text-center font-display text-[20px] font-medium sm:min-w-48 sm:text-[24px]">
        {MONTHS[month - 1]} {year}
      </div>
      <button type="button" aria-label="Следующий месяц" onClick={() => step(1)} className={btn}>
        <ChevronRight className="size-[18px]" strokeWidth={2} />
      </button>
    </div>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl bg-raised px-5 py-4 text-[16px] text-ink-2">{children}</p>;
}

/** Заглушка на время загрузки: плоский блок. */
export function Skeleton({ h }: { h: number }) {
  return <div className="rounded-3xl bg-raised" style={{ height: h }} aria-busy="true" />;
}
