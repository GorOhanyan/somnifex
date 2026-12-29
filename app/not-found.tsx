import type { Metadata } from "next";
import Link from "next/link";
import Shell from "@/components/Shell";
import { SECTIONS } from "@/components/home/sections";
import { btnPrimary, btnSecondary, chip } from "@/components/ui";

export const metadata: Metadata = { title: "Страница не найдена" };

export default function NotFound() {
  return (
    <Shell lang="ru">
      <section className="mx-auto grid max-w-[1320px] items-center gap-10 px-4 pt-8 pb-14 sm:px-6 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:pt-12 md:pb-20">
        <div className="rise">
          <p className="mb-5 text-[15px] font-medium text-ink-2">Ошибка 404</p>
          <h1 className="font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium">Такой страницы нет</h1>
          <p className="mt-5 max-w-[46ch] text-[18px] leading-[1.5] text-ink-2">Возможно, адрес изменился или в ссылке опечатка. Начните с главной или найдите свой сон в соннике.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/" className={btnPrimary}>
              На главную
            </Link>
            <Link href="/sonnik/" className={btnSecondary}>
              Открыть сонник
            </Link>
          </div>
          <ul className="mt-10 flex flex-wrap gap-2">
            {SECTIONS.filter((s) => s.id !== "sonnik").map((s) => (
              <li key={s.id}>
                <Link href={s.href} className={chip}>
                  {s.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        {/* 4 0 4: two half-moons around a new moon */}
        <svg viewBox="0 0 420 200" className="fade mx-auto block h-auto w-full max-w-[420px]" role="img" aria-label="404">
          <circle cx="70" cy="100" r="62" fill="var(--text)" />
          <path d="M70 38a62 62 0 0 1 0 124z" fill="var(--ochre)" />
          <circle cx="210" cy="100" r="62" fill="none" stroke="var(--text)" strokeWidth="2" strokeDasharray="3 7" />
          <circle cx="210" cy="100" r="40" fill="var(--candle)" />
          <circle cx="350" cy="100" r="62" fill="var(--text)" />
          <path d="M350 38a62 62 0 0 0 0 124z" fill="var(--lapis)" />
        </svg>
      </section>
    </Shell>
  );
}
