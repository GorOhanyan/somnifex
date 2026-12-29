"use client";
import Link from "next/link";
import { CalendarDays, Scissors, Sprout, Cake, MoonStar } from "lucide-react";
import { DayDetail } from "./DayDetail";
import { CitySelect, Notice, Skeleton } from "./controls";
import { MoonPhase } from "./MoonPhase";
import { MONTHS_GEN, placeQuery, todayIn, useApi, useCity, type ContentData, type DayData, type MonthData } from "./api";

const LINKS = [
  { href: "/luna/kalendar/", t: "Лунный календарь", d: "Фазы и лунные дни на месяц", Icon: CalendarDays, bg: "bg-ochre" },
  { href: "/luna/bez-kursa/", t: "Луна без курса", d: "Когда лучше не начинать дела", Icon: MoonStar, bg: "bg-raised" },
  { href: "/luna/strizhki/", t: "Календарь стрижек", d: "Благоприятные дни месяца", Icon: Scissors, bg: "bg-raised" },
  { href: "/luna/posevnoi-kalendar/", t: "Посевной календарь", d: "Когда сеять и сажать", Icon: Sprout, bg: "bg-raised" },
  { href: "/luna/lunnyi-den-rozhdeniya/", t: "Лунный день рождения", d: "Ваш день и его значение", Icon: Cake, bg: "bg-ochre" },
];

function Band({ day, month, today }: { day: DayData; month?: MonthData; today: string }) {
  const p = day.phase;
  const next = month?.days.find((d) => d.date > today && d.events.some((e) => e.key === "full" || e.key === "new"));
  const nextEv = next?.events.find((e) => e.key === "full" || e.key === "new");
  const n = month?.days.length ?? 0;
  const facts = [
    { k: "Лунный день", v: `${day.lunar_day}-й` },
    { k: "Освещённость", v: `${String(p.illumination).replace(".", ",")} %` },
    { k: "Луна в знаке", v: day.sign.name },
    next && nextEv ? { k: nextEv.key === "full" ? "Полнолуние" : "Новолуние", v: `${Number(next.date.slice(8))} ${MONTHS_GEN[Number(next.date.slice(5, 7)) - 1]}` } : { k: "Рост", v: p.waxing ? "растёт" : "убывает" },
  ];
  return (
    <section className="bg-lapis text-bg" aria-labelledby="h-today">
      <div className="mx-auto grid max-w-[1320px] items-center gap-10 px-4 py-12 sm:px-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-14 md:py-20">
        <div className="mx-auto w-full max-w-[240px] md:max-w-[420px]">
          <MoonPhase fraction={p.fraction} size={420} className="!w-full" />
        </div>
        <div>
          <h2 id="h-today" className="font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">
            {p.name}, Луна в знаке {day.sign.name}
          </h2>
          <p className="mt-4 max-w-[52ch] text-[17px] leading-[1.5] text-[#D5DBF2]">
            {day.lunar_day}-й лунный день, {day.lunar_day_name.toLowerCase()}. {day.void_of_course.length > 0 ? "Сегодня есть интервал Луны без курса, важные начинания лучше отложить." : "Луна идёт с курсом, дела можно начинать."}
          </p>
          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
            {facts.map((f) => (
              <div key={f.k}>
                <dt className="text-[14px] text-[#D5DBF2]">{f.k}</dt>
                <dd className="mt-1 font-display text-[clamp(20px,2vw,28px)] leading-[1.15] font-medium">{f.v}</dd>
              </div>
            ))}
          </dl>
          {month && (
            <>
              <div
                className="mt-8 grid grid-cols-8 gap-1 sm:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]"
                style={{ "--n": n } as React.CSSProperties}
                role="img"
                aria-label={`Фазы Луны по дням месяца, сегодня ${Number(today.slice(8))}-е число`}
              >
                {month.days.map((d) => (
                  <span key={d.date} className={`block rounded-full p-[2px] ${d.date === today ? "outline-2 outline-ochre" : ""}`}>
                    <MoonPhase fraction={d.phase.fraction} size={60} className="!h-auto !w-full aspect-square" dark="var(--text)" light="var(--paper)" />
                  </span>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[14px] text-[#D5DBF2]">
                <span>Месяц по дням, сегодняшний обведён.</span>
                <Link href="/luna/kalendar/" className="font-medium text-ochre underline decoration-2 underline-offset-4">
                  Лунный календарь
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export function TodayView() {
  const { city, setCity } = useCity();
  const date = todayIn(city.tz);
  const day = useApi<DayData>(`/api/moon/day?date=${date}&${placeQuery(city)}`);
  const month = useApi<MonthData>(`/api/moon/month?year=${date.slice(0, 4)}&month=${Number(date.slice(5, 7))}&${placeQuery(city)}`);
  const content = useApi<ContentData>("/api/moon/days");
  const box = "mx-auto max-w-[1320px] px-4 sm:px-6";
  return (
    <>
      {day.data ? <Band day={day.data} month={month.data} today={date} /> : <div className={box}>{day.error ? <Notice>{day.error}</Notice> : <Skeleton h={420} />}</div>}
      <div className={`${box} pt-10 md:pt-14`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">
            Сегодня, {new Date().toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: city.tz })}
          </h2>
          <CitySelect city={city} onChange={setCity} />
        </div>
        {day.data && (
          <div className="mt-6">
            <DayDetail day={day.data} content={content.data} big />
          </div>
        )}
        <nav aria-label="Разделы о Луне" className="mt-16 grid gap-1 pb-16 sm:grid-cols-2 lg:grid-cols-3">
          {LINKS.map(({ href, t, d, Icon, bg }) => (
            <Link key={href} href={href} className={`flex items-start gap-3 rounded-2xl p-5 text-ink transition-colors duration-150 hover:bg-ink hover:text-bg ${bg}`}>
              <Icon className="mt-0.5 size-[20px] shrink-0" strokeWidth={2} />
              <span>
                <span className="block font-display text-[18px] font-medium">{t}</span>
                <span className="block text-[15px] opacity-80">{d}</span>
              </span>
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}
