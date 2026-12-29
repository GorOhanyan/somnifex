"use client";
import { useMemo, useState } from "react";
import { birthNumber, nameNumber } from "./numerology";
import { input } from "@/components/ui";
import { DatePicker } from "@/components/pickers";

function Result({ n, sub, text, tone }: { n: number; sub: React.ReactNode; text?: string; tone: "lapis" | "ochre" }) {
  return (
    <div className="rise mt-6 flex flex-col gap-5 sm:flex-row sm:items-start">
      <span className={`grid size-28 shrink-0 place-items-center rounded-full bg-bg font-display text-[64px] leading-none ${tone === "lapis" ? "text-lapis" : "text-candle"}`}>{n}</span>
      <div>
        <div className="text-[15px] opacity-80">{sub}</div>
        <p className="mt-2 text-[17px] leading-[1.55]">{text}</p>
      </div>
    </div>
  );
}

export default function NumberCalc({ birthMeanings, nameMeanings }: { birthMeanings: Record<number, string>; nameMeanings: Record<number, string> }) {
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const nn = useMemo(() => (name.trim() ? nameNumber(name) : null), [name]);
  const bn = useMemo(() => {
    const m = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? birthNumber(Number(m[3]), Number(m[2]), Number(m[1])) : null;
  }, [date]);

  return (
    <div className="grid gap-1 lg:grid-cols-2">
      <section className="bg-lapis p-6 text-bg md:p-10">
        <svg viewBox="0 0 60 30" className="mb-6 w-16" aria-hidden><path d="M0 30A15 15 0 0 1 30 30Z" fill="var(--ochre)" /><circle cx="45" cy="15" r="15" fill="var(--bg)" /></svg>
        <h2 className="font-display text-[clamp(24px,2.4vw,30px)] leading-[1.15] font-medium">Число рождения</h2>
        <p className="mt-2 text-[16px] opacity-80">Мера силы и способностей: что вы есть и на что способны.</p>
        <div className="mt-6 max-w-[320px]" role="group" aria-label="Дата рождения">
          <span className="mb-2 block text-[15px] font-medium">Дата рождения</span>
          <DatePicker value={date} onChange={setDate} />
        </div>
        <div aria-live="polite">
          {bn ? (
            <Result n={bn.result} tone="lapis" sub={<>Сумма цифр даты: {bn.total}</>} text={birthMeanings[bn.result]} />
          ) : (
            <p className="mt-6 text-[15px] opacity-80">Выберите дату, и число появится здесь.</p>
          )}
        </div>
      </section>

      <section className="bg-ochre p-6 text-ink md:p-10">
        <svg viewBox="0 0 60 30" className="mb-6 w-16" aria-hidden><path d="M0 30V15A15 15 0 0 1 30 15V30Z" fill="var(--text)" /><circle cx="45" cy="15" r="15" fill="var(--candle)" /></svg>
        <h2 className="font-display text-[clamp(24px,2.4vw,30px)] leading-[1.15] font-medium">Число имени</h2>
        <p className="mt-2 text-[16px] opacity-80">Линия, следуя которой человек может рассчитывать на успех.</p>
        <label className="mt-6 block text-[15px] font-medium" htmlFor="nm">Имя и фамилия</label>
        <input id="nm" value={name} onChange={(e) => setName(e.target.value)} placeholder="Минас Через" className={`${input} mt-2`} />
        <p className="mt-2 text-[14px] opacity-80">Лучше всего по-армянски. Буквы кириллицы сопоставляются с армянскими приближённо.</p>
        <div aria-live="polite">
          {nn ? (
            <Result
              n={nn.result}
              tone="ochre"
              sub={
                <>
                  <ul>
                    {nn.parts.map((p) => (
                      <li key={p.word} className="tabular-nums">{p.word}: {p.digits.join("+")} = {p.sum}</li>
                    ))}
                  </ul>
                  <span className="tabular-nums">Сумма: {nn.total}</span>
                </>
              }
              text={nameMeanings[nn.result]}
            />
          ) : (
            <p className="mt-6 text-[15px] opacity-80">Введите имя, и число появится здесь.</p>
          )}
        </div>
      </section>
    </div>
  );
}
