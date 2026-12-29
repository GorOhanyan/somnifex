import type { Metadata } from "next";
import Shell from "@/components/Shell";
import NatalApp from "@/components/natal/NatalApp";

export const metadata: Metadata = {
  title: "Натальная карта онлайн: расчёт по дате, времени и месту рождения",
  description:
    "Бесплатный расчёт натальной карты: колесо, положение планет в знаках и домах, аспекты, асцендент и MC, толкование каждой позиции. Системы домов Плацидус, Кох, равнодомная и целые знаки.",
};

export default function Page() {
  return (
    <Shell lang="ru">
      <section className="mx-auto grid max-w-[1320px] items-center gap-8 px-4 pt-8 pb-10 sm:px-6 md:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] md:pt-12 md:pb-12">
        <div className="rise">
          <h1 className="font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium">Натальная карта</h1>
          <p className="mt-5 max-w-[54ch] text-[18px] leading-[1.5] text-ink-2">
            Карта неба на момент вашего рождения: где стояли планеты, какой знак восходил на горизонте и в какие области жизни попали
            планеты. Введите дату, время и город рождения. Чем точнее время, тем надёжнее асцендент и дома.
          </p>
        </div>
        <svg viewBox="0 0 200 200" aria-hidden className="fade mx-auto hidden w-full max-w-[220px] md:block">
          {["var(--candle)", "var(--ochre)", "var(--text)", "var(--lapis)"].map((c, i) => (
            <path key={c} d={`M100 100L${100 + 96 * Math.cos((i * Math.PI) / 2)} ${100 + 96 * Math.sin((i * Math.PI) / 2)}A96 96 0 0 1 ${100 + 96 * Math.cos(((i + 1) * Math.PI) / 2)} ${100 + 96 * Math.sin(((i + 1) * Math.PI) / 2)}Z`} fill={c} stroke="var(--bg)" strokeWidth="3" />
          ))}
          <circle cx="100" cy="100" r="52" fill="var(--bg)" />
          <circle cx="100" cy="100" r="52" fill="none" stroke="var(--text)" strokeWidth="3" />
          <circle cx="100" cy="100" r="8" fill="var(--candle)" />
        </svg>
      </section>
      <NatalApp />
    </Shell>
  );
}
