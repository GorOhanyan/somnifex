import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Shell from "@/components/Shell";
import { Container } from "@/components/pages";
import SignGrid from "@/components/goroskop/SignGrid";
import SignRing from "@/components/goroskop/SignRing";
import { allSigns } from "@/components/goroskop/data";
import { EL_BG, EL_NAME, type El } from "@/components/goroskop/elements";

export const metadata: Metadata = {
  title: "Гороскоп на сегодня для всех знаков зодиака",
  description: "Ежедневный гороскоп для 12 знаков: считаем положение Луны, Солнца и аспекты планет к вашему знаку. На сегодня, завтра, неделю и месяц.",
};

export default function Page() {
  const items = allSigns().map((s) => ({ slug: s.slug, name: s.name, dates: s.dates }));
  const els: El[] = ["fire", "earth", "air", "water"];
  return (
    <Shell lang="ru">
      <Container className="grid items-center gap-10 pt-8 pb-12 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:pt-12 md:pb-16">
        <div className="rise">
          <h1 className="font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium">Гороскоп на сегодня</h1>
          <p className="mt-5 max-w-[46ch] text-[18px] leading-[1.5] text-ink-2">
            Прогноз считается по реальному положению планет: в какой дом вашего знака пришла Луна, где стоит Солнце, какие планеты образуют аспекты и есть ли ретроградные.
          </p>
          <p className="mt-6 text-[15px] text-ink-2">Выберите знак в кольце или в списке ниже.</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {els.map((e) => (
              <li key={e} className={`inline-flex min-h-9 items-center rounded-full px-4 text-[15px] font-medium ${EL_BG[e]}`}>
                {EL_NAME[e]}
              </li>
            ))}
          </ul>
        </div>
        <div className="fade mx-auto w-full max-w-[460px]">
          <SignRing items={items} />
        </div>
      </Container>
      <Container className="pb-4">
        <SignGrid items={items} />
      </Container>
      <Container className="mt-14 mb-16">
        <Link
          href="/goroskop/sovmestimost/"
          className="group flex min-h-[44px] items-center justify-between gap-6 rounded-3xl bg-lapis p-6 text-bg transition-colors duration-150 hover:bg-ink md:p-10"
        >
          <div>
            <h2 className="font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">Совместимость знаков</h2>
            <p className="mt-3 max-w-[52ch] text-[16px] leading-[1.5] opacity-85">Любовь, дружба и брак для любой пары из 78 сочетаний знаков зодиака.</p>
          </div>
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-ochre text-ink">
            <ArrowRight className="size-5" strokeWidth={2} />
          </span>
        </Link>
      </Container>
    </Shell>
  );
}
