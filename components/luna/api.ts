"use client";
import { useEffect, useState } from "react";

export type City = { id: string; name: string; lat: number; lon: number; tz: string };

export const CITIES: City[] = [
  { id: "moskva", name: "Москва", lat: 55.7558, lon: 37.6173, tz: "Europe/Moscow" },
  { id: "spb", name: "Санкт-Петербург", lat: 59.9343, lon: 30.3351, tz: "Europe/Moscow" },
  { id: "kaliningrad", name: "Калининград", lat: 54.7104, lon: 20.4522, tz: "Europe/Kaliningrad" },
  { id: "ekb", name: "Екатеринбург", lat: 56.8389, lon: 60.6057, tz: "Asia/Yekaterinburg" },
  { id: "novosibirsk", name: "Новосибирск", lat: 55.0084, lon: 82.9357, tz: "Asia/Novosibirsk" },
  { id: "vladivostok", name: "Владивосток", lat: 43.1155, lon: 131.8855, tz: "Asia/Vladivostok" },
  { id: "erevan", name: "Ереван", lat: 40.1792, lon: 44.4991, tz: "Asia/Yerevan" },
  { id: "tbilisi", name: "Тбилиси", lat: 41.7151, lon: 44.8271, tz: "Asia/Tbilisi" },
  { id: "baku", name: "Баку", lat: 40.4093, lon: 49.8671, tz: "Asia/Baku" },
  { id: "minsk", name: "Минск", lat: 53.9006, lon: 27.559, tz: "Europe/Minsk" },
  { id: "kiev", name: "Киев", lat: 50.4501, lon: 30.5234, tz: "Europe/Kyiv" },
  { id: "almaty", name: "Алма-Ата", lat: 43.2389, lon: 76.8897, tz: "Asia/Almaty" },
];

const KEY = "luna-city";

/** Выбранный город хранится в браузере; до загрузки используется Москва. */
export function useCity() {
  const [id, setId] = useState("moskva");
  useEffect(() => {
    const v = localStorage.getItem(KEY);
    if (v && CITIES.some((c) => c.id === v)) setId(v);
  }, []);
  const city = CITIES.find((c) => c.id === id) ?? CITIES[0];
  return {
    city,
    setCity: (v: string) => {
      setId(v);
      localStorage.setItem(KEY, v);
    },
  };
}

export const placeQuery = (c: City) => `lat=${c.lat}&lon=${c.lon}&tz=${encodeURIComponent(c.tz)}`;

/** Сегодняшняя дата ГГГГ-ММ-ДД в часовом поясе города. */
export function todayIn(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function useApi<T>(url: string | null) {
  const [state, setState] = useState<{ url: string | null; data?: T; error?: string }>({ url: null });
  useEffect(() => {
    if (!url) return;
    let off = false;
    fetch(url)
      .then(async (r) => {
        const j = await r.json().catch(() => null);
        if (!r.ok) throw new Error(j?.message ?? "Не удалось получить данные, попробуйте позже");
        return j as T;
      })
      .then((data) => !off && setState({ url, data }))
      .catch((e: Error) => !off && setState({ url, error: e.message }));
    return () => {
      off = true;
    };
  }, [url]);
  const ready = state.url === url;
  return { data: ready ? state.data : undefined, error: ready ? state.error : undefined, loading: !!url && !ready };
}

// ── типы ответов ──

export type Rating = "good" | "neutral" | "bad";
export type LunarDayPart = { n: number; name: string; start: string; end: string | null; starts_today: boolean; ends_today: boolean };
export type SignPart = { sign: string; slug: string; from: string; to: string; enters_today: boolean; leaves_today: boolean };
export type Voc = {
  start: string;
  end: string;
  hours: number;
  sign: string;
  next_sign: string;
  from_ingress: boolean;
  last_aspect: { time: string; planet: string; aspect: string; angle: number } | null;
  starts_today: boolean;
  ends_today: boolean;
};
export type DayData = {
  date: string;
  weekday: number;
  phase: { key: string; name: string; index: number; elongation: number; illumination: number; waxing: boolean; fraction: number };
  sign: { name: string; slug: string };
  signs: SignPart[];
  lunar_day: number;
  lunar_day_name: string;
  lunar_days: LunarDayPart[];
  void_of_course: Voc[];
  events: { key: string; name: string; time: string }[];
  eclipses: { kind: "solar" | "lunar"; name: string; type: string; time: string }[];
  haircut: { rating: Rating; score: number; reasons: string[]; effect: string };
  garden: { rating: Rating; tips: string[]; avoid: string[]; waxing: boolean };
};
export type MonthData = { year: number; month: number; first_weekday: number; days: DayData[] };

export type DayText = {
  n: number;
  name: string;
  symbol: string;
  tone: string;
  character: string;
  do: string[];
  avoid: string[];
  dream: string;
  dream_trust: string;
  haircut: string;
};
export type SignText = { sign: string; slug: string; text: string; good: string[]; avoid: string[] };
export type ContentData = { days: DayText[]; signs: SignText[]; phases: { key: string; name: string; text: string }[] };

export type BirthData = {
  lunar_day: number;
  lunar_day_name: string;
  info: DayText | null;
  day_start: string | null;
  day_end: string | null;
  moon_sign: { name: string; slug: string };
  sun_sign: { name: string; slug: string };
  phase: { key: string; name: string; illumination: number; waxing: boolean; fraction: number };
  sign_text: SignText | null;
  time_known: boolean;
  note: string;
  date: string;
};

// ── форматирование ──

export const MONTHS = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
export const MONTHS_GEN = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
export const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export const hhmm = (iso: string) => iso.slice(11, 16);
export function dm(iso: string) {
  return `${Number(iso.slice(8, 10))} ${MONTHS_GEN[Number(iso.slice(5, 7)) - 1]}`;
}
export const dmTime = (iso: string) => `${dm(iso)}, ${hhmm(iso)}`;
export function fmtHours(h: number) {
  const m = Math.round(h * 60);
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return hh ? (mm ? `${hh} ч ${mm} мин` : `${hh} ч`) : `${mm} мин`;
}

export const RATING_LABEL: Record<Rating, string> = { good: "благоприятно", neutral: "нейтрально", bad: "неблагоприятно" };
