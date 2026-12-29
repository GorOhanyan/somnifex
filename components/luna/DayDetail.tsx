import Link from "next/link";
import { MoonPhase } from "./MoonPhase";
import { RatingMark } from "./RatingMark";
import { dm, dmTime, fmtHours, hhmm, type ContentData, type DayData } from "./api";

const Row = ({ k, children }: { k: string; children: React.ReactNode }) => (
  <div className="grid gap-1 border-t-2 border-ink py-4 sm:grid-cols-[11rem_1fr] sm:gap-6">
    <dt className="text-[15px] text-ink-3">{k}</dt>
    <dd className="text-[16px] leading-[1.55] text-ink">{children}</dd>
  </div>
);

/** Подробности одного дня: фаза, лунные дни, знак, Луна без курса, события, оценки. */
export function DayDetail({ day, content, big = false }: { day: DayData; content?: ContentData; big?: boolean }) {
  const p = day.phase;
  const dayText = content?.days.find((d) => d.n === day.lunar_day);
  const signText = content?.signs.find((s) => s.sign === day.sign.name);
  return (
    <section className={`grid gap-8 md:gap-12 ${big ? "" : "md:grid-cols-[auto_1fr]"}`}>
      {!big && (
        <div className="flex flex-col items-center gap-4 md:items-start">
          <MoonPhase fraction={p.fraction} size={180} />
          <div className="text-center text-[15px] text-ink-3 md:text-left">
            освещено <span className="tabular-nums text-ink-2">{String(p.illumination).replace(".", ",")}%</span>
            <br />
            {p.waxing ? "растущая" : "убывающая"}
          </div>
        </div>
      )}
      <div>
        {!big && <h2 className="font-display text-[26px] leading-tight font-medium">{p.name}</h2>}
        <dl className="mt-4">
          <Row k="Лунный день">
            {day.lunar_days.length === 0 && "не определён"}
            <ul className="space-y-1">
              {day.lunar_days.map((l) => (
                <li key={l.start}>
                  <Link href={`/luna/lunnye-dni/${l.n}/`} className="text-ink font-medium underline decoration-2 decoration-line-strong underline-offset-4 transition-colors duration-150 hover:decoration-candle">
                    {l.n}-й, {l.name}
                  </Link>
                  <span className="text-ink-2">
                    {" "}
                    {l.starts_today ? `с ${hhmm(l.start)}` : `с ${dmTime(l.start)}`}
                    {l.end && (l.ends_today ? ` до ${hhmm(l.end)}` : ` до ${dmTime(l.end)}`)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[15px] text-ink-3">Лунные сутки начинаются с восхода Луны в выбранном городе</p>
          </Row>
          <Row k="Луна в знаке">
            <ul className="space-y-1">
              {day.signs.map((s) => (
                <li key={s.from}>
                  <Link href={`/goroskop/${s.slug}/`} className="font-medium underline decoration-2 decoration-line-strong underline-offset-4 transition-colors duration-150 hover:decoration-candle">
                    {s.sign}
                  </Link>
                  <span className="text-ink-2">
                    {s.enters_today ? ` с ${hhmm(s.from)}` : ""}
                    {s.leaves_today ? ` до ${hhmm(s.to)}` : ""}
                    {!s.enters_today && !s.leaves_today ? " весь день" : ""}
                  </span>
                </li>
              ))}
            </ul>
            {signText && day.signs.length === 1 && <p className="mt-2 text-ink-2">{signText.text}</p>}
          </Row>
          <Row k="Луна без курса">
            {day.void_of_course.length === 0 ? (
              <span className="text-ink-2">В этот день нет</span>
            ) : (
              <ul className="space-y-2">
                {day.void_of_course.map((v) => (
                  <li key={v.start}>
                    с {dmTime(v.start)} до {dmTime(v.end)}
                    <span className="text-ink-2"> · {fmtHours(v.hours)}</span>
                    <div className="text-[15px] text-ink-3">
                      {v.last_aspect
                        ? `последний аспект: ${v.last_aspect.aspect} к ${v.last_aspect.planet} в ${hhmm(v.last_aspect.time)}`
                        : `с момента входа в знак ${v.sign}, аспектов не было`}
                      {`, дальше знак ${v.next_sign}`}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Row>
          {(day.events.length > 0 || day.eclipses.length > 0) && (
            <Row k="События">
              <ul className="space-y-1">
                {day.events.map((e) => (
                  <li key={e.key + e.time}>
                    {e.name} <span className="text-ink-2">в {hhmm(e.time)}</span>
                  </li>
                ))}
                {day.eclipses.map((e) => (
                  <li key={e.time + e.kind}>
                    {e.name} <span className="text-ink-2">в {hhmm(e.time)}</span>
                  </li>
                ))}
              </ul>
            </Row>
          )}
          <Row k="Стрижка">
            <RatingMark rating={day.haircut.rating} text />
            <p className="mt-1 text-[15px] text-ink-2">{day.haircut.effect}</p>
          </Row>
          <Row k="Сад и огород">
            <RatingMark rating={day.garden.rating} text />
            <ul className="mt-1 space-y-0.5 text-[15px] text-ink-2">
              {day.garden.tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
              {day.garden.avoid.map((t) => (
                <li key={t} className="text-ink-3">
                  Не стоит: {t.charAt(0).toLowerCase() + t.slice(1)}
                </li>
              ))}
            </ul>
          </Row>
        </dl>
        {dayText && (
          <div className="mt-6 rounded-3xl bg-raised p-6">
            <div className="text-[15px] text-ink-3">
              {dayText.n}-й лунный день · {dayText.symbol}
            </div>
            <p className="mt-2 text-[16px] leading-[1.6] text-ink-2">{dayText.character}</p>
            <Link href={`/luna/lunnye-dni/${dayText.n}/`} className="mt-3 inline-block text-sm text-ink font-medium underline decoration-2 decoration-line-strong underline-offset-4 transition-colors duration-150 hover:decoration-candle">
              Что делать и чего избегать
            </Link>
          </div>
        )}
        <p className="mt-4 text-[14px] text-ink-3">{dm(day.date)}. Время местное.</p>
      </div>
    </section>
  );
}
