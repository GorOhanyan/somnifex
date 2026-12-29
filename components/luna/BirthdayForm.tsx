"use client";
import Link from "next/link";
import { useState } from "react";
import { DatePicker, TimeField } from "@/components/pickers";
import { btnPrimary } from "@/components/ui";
import { CitySelect, Notice } from "./controls";
import { MoonPhase } from "./MoonPhase";
import { dmTime, placeQuery, useApi, useCity, type BirthData } from "./api";

export function BirthdayForm() {
  const { city, setCity } = useCity();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [query, setQuery] = useState<string | null>(null);
  const res = useApi<BirthData>(query);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;
    setQuery(`/api/moon/birthday?date=${date}${time ? `&time=${time}` : ""}&${placeQuery(city)}`);
  };
  const r = res.data;
  return (
    <>
      <form onSubmit={submit} className="grid max-w-[760px] gap-5 rounded-3xl border-2 border-ink bg-card p-5 sm:grid-cols-2 sm:p-8">
        <div>
          <DatePicker value={date} onChange={setDate} label="Дата рождения" min="1900-01-01" max="2100-12-31" />
        </div>
        <div>
          <TimeField value={time} onChange={setTime} label="Время рождения, если известно" />
        </div>
        <div className="sm:col-span-2">
          <CitySelect city={city} onChange={setCity} label="Место рождения" />
        </div>
        <div className="sm:col-span-2">
          <button type="submit" disabled={!date || res.loading} className={`${btnPrimary} w-full sm:w-auto`}>
            Узнать лунный день
          </button>
        </div>
      </form>
      <div className="mt-10" aria-live="polite">
        {res.error && <Notice>{res.error}</Notice>}
        {r && (
          <article className="grid gap-8 rounded-3xl bg-lapis p-6 text-bg sm:p-10 md:grid-cols-[auto_1fr] md:gap-12">
            <MoonPhase fraction={r.phase.fraction} size={200} className="mx-auto" />
            <div>
              <p className="text-[15px] text-[#D5DBF2]">Ваш лунный день</p>
              <h2 className="font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">
                {r.lunar_day}-й, {r.lunar_day_name}
              </h2>
              <p className="mt-3 text-[#D5DBF2]">
                {r.phase.name}, Луна в знаке {r.moon_sign.name}, Солнце в знаке {r.sun_sign.name}
                {r.day_start && ` · эти сутки шли с ${dmTime(r.day_start)}${r.day_end ? ` до ${dmTime(r.day_end)}` : ""}`}
              </p>
              {!r.time_known && <p className="mt-2 text-[15px] text-[#D5DBF2]">{r.note}</p>}
              {r.info && (
                <div className="mt-6 space-y-4 text-[16px] leading-[1.6]">
                  <p>{r.info.character}</p>
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div>
                      <h3 className="font-display text-[18px] font-medium">Что даётся в эти сутки</h3>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-[#D5DBF2]">
                        {r.info.do.map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h3 className="font-display text-[18px] font-medium">Чего стоит остерегаться</h3>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-[#D5DBF2]">
                        {r.info.avoid.map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  {r.sign_text && <p className="text-[#D5DBF2]">{r.sign_text.text}</p>}
                  <Link href={`/luna/lunnye-dni/${r.lunar_day}/`} className="inline-block font-medium text-ochre underline decoration-2 underline-offset-4">
                    Подробно о {r.lunar_day}-м лунном дне
                  </Link>
                </div>
              )}
            </div>
          </article>
        )}
      </div>
    </>
  );
}
