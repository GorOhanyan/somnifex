"use client";
import { useEffect, useState } from "react";
import Rating from "./Rating";
import { EL_FILL, EL_OF } from "./elements";
import type { SignSlug } from "./data";

type Ratings = { general: number; love: number; work: number; health: number };
type Texts = { general: string; love: string; work: string; health: string };
type Day = {
  date: string; headline: string; moon_sign: string; moon_house: number; phase_name: string; retro: string[];
  aspects: { planet: string; aspect: string; orb: number }[]; texts: Texts; ratings: Ratings;
};
type Period = {
  label: string; texts: Texts; ratings: Ratings;
  key_dates: { date: string; title: string; text: string }[];
  days: { date: string; headline: string; moon_sign: string; ratings: Ratings }[];
};
type Tab = "today" | "tomorrow" | "week" | "month";

const TABS: { id: Tab; label: string }[] = [
  { id: "today", label: "Сегодня" },
  { id: "tomorrow", label: "Завтра" },
  { id: "week", label: "Неделя" },
  { id: "month", label: "Месяц" },
];
const AREAS: { id: keyof Texts; label: string }[] = [
  { id: "general", label: "Общее" },
  { id: "love", label: "Любовь" },
  { id: "work", label: "Работа и деньги" },
  { id: "health", label: "Здоровье" },
];

const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const fmt = (iso: string, long = true) =>
  new Date(iso + "T12:00:00").toLocaleDateString("ru-RU", long ? { day: "numeric", month: "long", weekday: "long" } : { day: "numeric", month: "long" });

async function get<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message ?? "Не удалось загрузить гороскоп");
  return r.json();
}

function Areas({ texts, ratings }: { texts: Texts; ratings: Ratings }) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
        {AREAS.map((a, i) => (
          <a key={a.id} href={`#area-${a.id}`} className={`p-4 ${i === 0 ? "bg-ink text-bg" : "bg-raised text-ink"}`}>
            <div className="text-[14px] opacity-80">{a.label}</div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-display text-[34px] leading-none font-medium">{ratings[a.id]}</span>
              <span className="text-[14px] opacity-70">из 5</span>
            </div>
            <Rating value={ratings[a.id]} label={a.label} className="mt-3 w-full" seg="h-2 flex-1" />
          </a>
        ))}
      </div>
      <div className="mt-10 space-y-10">
        {AREAS.map((a) => (
          <section key={a.id} id={`area-${a.id}`} className="scroll-mt-24 border-t-2 border-ink pt-5">
            <h3 className="mb-3 font-display text-[22px] font-medium">{a.label}</h3>
            <div className="max-w-[62ch] space-y-3 text-[17px] leading-[1.6] text-ink-2">
              {texts[a.id].split("\n\n").map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Flat column chart of the general rating per day. */
function DaysChart({ days, color }: { days: Period["days"]; color: string }) {
  if (!days?.length) return null;
  return (
    <section className="mt-10" aria-label="Общая оценка по дням">
      <h3 className="mb-4 font-display text-[22px] font-medium">Дни периода</h3>
      <div className="flex h-28 items-end gap-[3px]" style={{ color }}>
        {days.map((d) => (
          <span
            key={d.date}
            title={`${fmt(d.date, false)}: ${d.ratings.general} из 5`}
            className="flex-1 rounded-t-sm bg-current"
            style={{ height: `${Math.max(1, d.ratings.general) * 20}%` }}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[14px] text-ink-2">
        <span>{fmt(days[0].date, false)}</span>
        <span>{fmt(days[days.length - 1].date, false)}</span>
      </div>
    </section>
  );
}

export default function SignTabs({ sign }: { sign: string }) {
  const color = EL_FILL[EL_OF[sign as SignSlug] ?? "air"];
  const [tab, setTab] = useState<Tab>("today");
  const [today, setToday] = useState<string | null>(null);
  const [day, setDay] = useState<Day | null>(null);
  const [period, setPeriod] = useState<Period | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    get<Day>(`/api/horoscope/day?sign=${sign}`)
      .then((d) => { setToday(d.date); setDay(d); })
      .catch((e) => setErr(e.message));
  }, [sign]);

  useEffect(() => {
    if (!today) return;
    setErr("");
    setPeriod(null);
    if (tab === "today") return;
    if (tab === "tomorrow") {
      get<Day>(`/api/horoscope/day?sign=${sign}&date=${addDays(today, 1)}`).then(setTomorrow).catch((e) => setErr(e.message));
    } else if (tab === "week") {
      get<Period>(`/api/horoscope/week?sign=${sign}&date=${today}`).then(setPeriod).catch((e) => setErr(e.message));
    } else {
      const [y, m] = today.split("-");
      get<Period>(`/api/horoscope/month?sign=${sign}&year=${y}&month=${Number(m)}`).then(setPeriod).catch((e) => setErr(e.message));
    }
  }, [tab, today, sign]);

  const [tomorrow, setTomorrow] = useState<Day | null>(null);
  const shown = tab === "today" ? day : tab === "tomorrow" ? tomorrow : null;

  return (
    <div>
      <div role="tablist" aria-label="Период гороскопа" className="mb-8 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-full border-2 border-ink px-5 text-[16px] font-medium transition-colors duration-150 ${
              tab === t.id ? "bg-ink text-bg" : "text-ink hover:bg-ink hover:text-bg"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {err && <p className="rounded-3xl border-2 border-ink bg-card p-5 text-[16px] text-ink-2">{err}</p>}

      {!err && shown && (
        <div className="rise">
          <p className="text-[15px] text-ink-2">{fmt(shown.date)}</p>
          <p className="mt-1 font-display text-[clamp(22px,2.4vw,30px)] leading-[1.25] font-medium">{shown.headline}</p>
          <p className="mt-3 mb-8 text-[15px] leading-[1.5] text-ink-2">
            Луна в знаке {shown.moon_sign}, {shown.phase_name}.
            {shown.retro.length > 0 && ` Ретроградны: ${shown.retro.join(", ")}.`}
            {shown.aspects.length > 0 && ` Аспекты к знаку: ${shown.aspects.map((a) => `${a.planet}, ${a.aspect}`).join("; ")}.`}
          </p>
          <Areas texts={shown.texts} ratings={shown.ratings} />
        </div>
      )}

      {!err && (tab === "week" || tab === "month") && period && (
        <div className="rise">
          <p className="mb-6 text-[15px] text-ink-2">{period.label}</p>
          <Areas texts={period.texts} ratings={period.ratings} />
          <DaysChart days={period.days} color={color} />
          {period.key_dates.length > 0 && (
            <section className="mt-10">
              <h3 className="mb-4 font-display text-[22px] font-medium">Ключевые даты</h3>
              <ul className="grid gap-1">
                {period.key_dates.map((k, i) => (
                  <li key={i} className="grid gap-1 bg-raised p-4 sm:grid-cols-[160px_1fr] sm:gap-6">
                    <div className="text-[15px] font-medium text-ink">{fmt(k.date, false)}</div>
                    <div>
                      <div className="text-[16px] font-medium text-ink">{k.title}</div>
                      <p className="mt-1 text-[15px] leading-[1.5] text-ink-2">{k.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {!err && ((tab === "today" && !day) || (tab === "tomorrow" && !tomorrow) || ((tab === "week" || tab === "month") && !period)) && (
        <p className="text-[16px] text-ink-2">Считаю положение планет…</p>
      )}
    </div>
  );
}
