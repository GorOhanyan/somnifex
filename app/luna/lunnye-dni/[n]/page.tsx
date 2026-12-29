import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LunaFrame } from "@/components/luna/Frame";
import { MoonPhase } from "@/components/luna/MoonPhase";
import { lunarDay, lunarDays } from "@/components/luna/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return lunarDays().map((d) => ({ n: String(d.n) }));
}

const parse = (s: string) => (/^\d{1,2}$/.test(s) ? Number(s) : 0);

export async function generateMetadata({ params }: { params: Promise<{ n: string }> }): Promise<Metadata> {
  const { n } = await params;
  const d = lunarDay(parse(n));
  if (!d) return {};
  return {
    title: `${d.n}-й лунный день: ${d.name.toLowerCase()}, значение и сны`,
    description: `${d.n}-й лунный день, символ «${d.symbol.toLowerCase()}»: характер суток, что делать, чего избегать и как толковать сны.`,
  };
}

const HAIR: Record<string, string> = {
  good: "Считается благоприятным для стрижки.",
  neutral: "Для стрижки нейтральный: смотрите на знак Луны.",
  bad: "Для стрижки неблагоприятный: традиция советует отложить.",
};
const TRUST: Record<string, string> = {
  высокий: "Сны этих суток традиция считает вещими.",
  средний: "Сны этих суток считаются отчасти вещими: важны детали.",
  низкий: "Сны этих суток традиция считает неисполняющимися.",
  пустой: "Сны этих суток считаются «пустыми».",
};

export default async function Page({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params;
  const num = parse(n);
  const d = lunarDay(num);
  if (!d) notFound();
  const prev = lunarDay(num - 1);
  const next = lunarDay(num + 1);
  const list = "mt-3 list-disc space-y-1.5 pl-5 text-[16px] leading-[1.6] text-ink-2";
  const h2 = "font-display text-[clamp(22px,2.4vw,30px)] font-medium";
  return (
    <LunaFrame title={`${d.n}-й лунный день: ${d.name.toLowerCase()}`} lead={`Символ: ${d.symbol.toLowerCase()}. Настроение суток: ${d.tone}.`} wide={false} visual={<MoonPhase fraction={(d.n - 1) / 29.53} size={200} />}>
      <article className="space-y-10 pb-10 text-[17px] leading-[1.7]">
        <section>
          <h2 className={h2}>Характер дня</h2>
          <p className="mt-3 text-ink-2">{d.character}</p>
        </section>
        <div className="grid gap-10 sm:grid-cols-2">
          <section>
            <h2 className={h2}>Что делать</h2>
            <ul className={list}>
              {d.do.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className={h2}>Чего избегать</h2>
            <ul className={list}>
              {d.avoid.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </section>
        </div>
        <section>
          <h2 className={h2}>Сны этого дня</h2>
          <p className="mt-3 text-ink-2">{TRUST[d.dream_trust]}</p>
          <p className="mt-3 text-ink-2">{d.dream}</p>
          <p className="mt-3 text-ink-2">
            Значение образа из сна можно найти в <Link href="/sonnik/" className="font-medium text-candle underline decoration-2 underline-offset-4 transition-colors duration-150 hover:decoration-candle">соннике</Link>.
          </p>
        </section>
        <section>
          <h2 className={h2}>Стрижка и дела</h2>
          <p className="mt-3 text-ink-2">
            {HAIR[d.haircut]} Подробнее по дням месяца в <Link href="/luna/strizhki/" className="font-medium text-candle underline decoration-2 underline-offset-4 transition-colors duration-150 hover:decoration-candle">календаре стрижек</Link>, а когда начинаются эти сутки в вашем городе, видно в <Link href="/luna/kalendar/" className="font-medium text-candle underline decoration-2 underline-offset-4 transition-colors duration-150 hover:decoration-candle">лунном календаре</Link>.
          </p>
        </section>
        <nav aria-label="Соседние лунные дни" className="flex justify-between gap-4 border-t-2 border-ink pt-6 text-[15px]">
          {prev ? (
            <Link href={`/luna/lunnye-dni/${prev.n}/`} className="text-ink-2 transition-colors duration-150 hover:text-ink">
              {prev.n}-й день, {prev.name.toLowerCase()}
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link href={`/luna/lunnye-dni/${next.n}/`} className="text-right text-ink-2 transition-colors duration-150 hover:text-ink">
              {next.n}-й день, {next.name.toLowerCase()}
            </Link>
          )}
        </nav>
      </article>
    </LunaFrame>
  );
}
