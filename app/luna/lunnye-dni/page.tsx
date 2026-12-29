import type { Metadata } from "next";
import Link from "next/link";
import { LunaFrame } from "@/components/luna/Frame";
import { MoonPhase } from "@/components/luna/MoonPhase";
import { lunarDays } from "@/components/luna/data";

export const metadata: Metadata = {
  title: "Лунные дни: значение всех 30 лунных суток",
  description: "Характер каждого из 30 лунных дней: символ, что делать, чего избегать и как толковать сны.",
};

export default function Page() {
  const days = lunarDays();
  return (
    <LunaFrame title="Лунные дни" lead="Тридцать лунных суток от новолуния до новолуния. У каждых свой символ, характер, благоприятные дела и своё отношение ко снам.">
      <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-3">
        {days.map((d) => (
          <li key={d.n}>
            <Link href={`/luna/lunnye-dni/${d.n}/`} className={`flex h-full items-center gap-4 rounded-2xl p-4 text-ink transition-colors duration-150 hover:bg-ink hover:text-bg ${d.n % 5 === 0 ? "bg-ochre" : "bg-card"}`}>
              <MoonPhase fraction={(d.n - 1) / 29.53} size={44} />
              <span className="min-w-0">
                <span className="block font-display text-[18px] font-medium">
                  {d.n}. {d.name}
                </span>
                <span className="block text-[15px] opacity-75">{d.tone}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </LunaFrame>
  );
}
