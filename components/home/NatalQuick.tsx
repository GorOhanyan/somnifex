"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DatePicker, TimeField } from "../pickers";
import CityField from "../natal/CityField";
import { btnPrimary } from "../ui";
import { ELS, EL_FILL, P, SIGN_PREP, norm360, phasePath, polar, sector, skyAt } from "./sky";

const KEY = "erazahan.natal.v1"; // the same draft the full form reads
const ASPECTS: [number, string][] = [[0, "соединение"], [60, "секстиль"], [90, "квадрат"], [120, "трин"], [180, "оппозиция"]];

/** Short natal form: sends date, time and city to /natalnaya-karta/. The wheel is a live sketch of Sun and Moon on that date. */
export default function NatalQuick() {
  const router = useRouter();
  const [date, setDate] = useState("1990-06-15");
  const [time, setTime] = useState("12:00");
  const [city, setCity] = useState<{ id: number; label: string } | null>(null);

  const sk = useMemo(() => {
    const [y, m, d] = date.split("-").map(Number);
    const [hh, mm] = (time || "12:00").split(":").map(Number);
    if (!y || !m || !d) return null;
    const { sun, moon } = skyAt(Date.UTC(y, m - 1, d, hh || 0, mm || 0));
    let diff = Math.abs(sun - moon);
    if (diff > 180) diff = 360 - diff;
    const asp = ASPECTS.find((a) => Math.abs(diff - a[0]) <= 8)?.[1] ?? "";
    const e = norm360(moon - sun);
    return { sun, moon, asp, lit: (1 - Math.cos((e * Math.PI) / 180)) / 2, waxing: e < 180 };
  }, [date, time]);

  function go(e: React.FormEvent) {
    e.preventDefault();
    if (!date) return;
    if (city) {
      const p = new URLSearchParams({ d: date });
      if (time) p.set("t", time);
      p.set("c", String(city.id));
      p.set("cn", city.label);
      p.set("h", "placidus");
      router.push(`/natalnaya-karta/?${p}`);
      return;
    }
    try {
      localStorage.setItem(KEY, JSON.stringify({ date, time, unknown: !time, city: null, hs: "placidus" }));
    } catch {}
    router.push("/natalnaya-karta/");
  }

  const [sx, sy] = sk ? polar(sk.sun, 96) : [0, 0];
  const [mx, my] = sk ? polar(sk.moon, sk.asp === "соединение" ? 72 : 96) : [0, 0];

  return (
    <div className="grid items-center gap-10 border-t-2 border-ink pt-10 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-14 md:pt-14">
      <div>
        <h2 id="h-natal" className="font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">
          Натальная карта за минуту
        </h2>
        <p className="mt-4 max-w-[44ch] text-[18px] leading-[1.5] text-ink-2">Дата, время и город рождения — и вы получите круг с планетами, домами и аспектами с толкованием каждой позиции.</p>
        <form onSubmit={go} className="mt-8 grid max-w-[600px] grid-cols-2 gap-4">
          <DatePicker label="Дата рождения" value={date} onChange={setDate} min="1900-01-01" max="2100-12-31" className="max-[420px]:col-span-2" />
          <TimeField label="Время" step={5} value={time} onChange={setTime} className="max-[420px]:col-span-2" />
          <div className="col-span-2">
            <span className="mb-2 block text-[14px] font-medium">Город</span>
            <CityField value={city} onSelect={setCity} />
          </div>
          <button type="submit" className={`${btnPrimary} col-span-2 sm:justify-self-start`}>
            Построить карту
          </button>
        </form>
        <p className="mt-4 text-[14px] leading-[1.45] text-ink-2">Не знаете время — на странице карты можно отметить «Время неизвестно», карта построится без домов.</p>
      </div>
      <div>
        <div className="mx-auto w-full max-w-[300px] md:max-w-[420px]">
          <svg viewBox="-140 -140 280 280" className="block h-auto w-full" role="img" aria-label="Набросок карты: положение Солнца и Луны на введённую дату">
            {Array.from({ length: 12 }, (_, i) => (
              <g key={i}>
                <path d={sector(i * 30 + 0.6, (i + 1) * 30 - 0.6, 132, 114)} fill={EL_FILL[ELS[i % 4]]} />
                <path d={`M${P(i * 30, 108)}L${P(i * 30, 34)}`} stroke="var(--text)" strokeWidth="1" opacity=".25" />
              </g>
            ))}
            <circle r="108" fill="none" stroke="var(--text)" strokeWidth="2" />
            <circle r="34" fill="none" stroke="var(--text)" strokeWidth="2" />
            {sk && (
              <>
                {sk.asp && sk.asp !== "соединение" && <path d={`M${P(sk.sun, 96)}L${P(sk.moon, 96)}`} stroke="var(--candle)" strokeWidth="3" />}
                <circle r="11" fill="var(--ochre)" stroke="var(--text)" strokeWidth="2.5" transform={`translate(${sx} ${sy})`} />
                <g transform={`translate(${mx} ${my})`}>
                  <circle r="10" fill="var(--text)" />
                  <path d={phasePath(sk.lit, 10)} fill="var(--bg)" transform={sk.waxing ? undefined : "scale(-1 1)"} />
                </g>
              </>
            )}
          </svg>
        </div>
        <p className="mt-4 text-center">
          <b className="block min-h-[1.5em] text-[18px] font-semibold">
            {sk ? `Солнце в ${SIGN_PREP[Math.floor(sk.sun / 30) % 12]}, Луна в ${SIGN_PREP[Math.floor(sk.moon / 30) % 12]}${sk.asp ? ` · ${sk.asp}` : ""}` : ""}
          </b>
          <span className="text-[14px] leading-[1.45] text-ink-2">Набросок по дате, примерно. Точные градусы, дома и аспекты — после расчёта.</span>
        </p>
      </div>
    </div>
  );
}
