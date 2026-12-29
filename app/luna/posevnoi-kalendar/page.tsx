import type { Metadata } from "next";
import { LunaFrame } from "@/components/luna/Frame";
import { RatedMonth } from "@/components/luna/RatedMonth";

export const metadata: Metadata = {
  title: "Посевной лунный календарь садовода на месяц",
  description: "Лунный посевной календарь: в какие дни сеять, сажать и пересаживать, а в какие полоть, обрезать и убирать урожай.",
};

export default function Page() {
  return (
    <LunaFrame title="Посевной календарь" lead="Растущая Луна подходит для культур с урожаем над землёй, убывающая для корнеплодов, обрезки и сбора урожая. Лучшие знаки для посева: Рак, Скорпион, Рыбы, Телец и Весы.">
      <RatedMonth kind="garden" />
      <section className="mt-16 max-w-[720px] text-[16px] leading-[1.7] text-ink-2">
        <h2 className="mb-3 font-display text-[26px] font-normal text-ink">Правила календаря</h2>
        <p>
          В дни новолуния, полнолуния и затмений растениям дают покой: не сеют и не пересаживают. В неплодородных знаках (Овен, Близнецы, Лев, Водолей) занимаются прополкой, рыхлением и борьбой с вредителями. Неблагоприятные лунные дни 9, 15, 19, 23 и 29 не подходят для новых посадок. Это народная традиция, её используют как подсказку, а не как агрономическое правило.
        </p>
      </section>
    </LunaFrame>
  );
}
