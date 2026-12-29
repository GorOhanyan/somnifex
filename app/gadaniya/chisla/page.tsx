import type { Metadata } from "next";
import Link from "next/link";
import Shell from "@/components/Shell";
import { Wrap, crumb } from "@/components/journal/art";
import NumberCalc from "@/components/journal/NumberCalc";
import { numberMeanings } from "@/components/journal/data";
import { link } from "@/components/ui";

export const metadata: Metadata = {
  title: "Число имени и число рождения: расчёт по армянской нумерологии",
  description: "Посчитайте число рождения и число имени по таблице букв старого армянского источника и прочтите значение.",
};

export default function Page() {
  return (
    <Shell lang="ru">
      <Wrap className="pt-8 pb-20 md:pt-12">
        <nav><Link href="/gadaniya/" className={crumb}>Гадания</Link></nav>
        <h1 className="rise mt-6 font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium">Число рождения и число имени</h1>
        <p className="mt-5 max-w-[62ch] text-[18px] leading-[1.5] text-ink-2">
          Число рождения показывает, на что вы способны, а число имени, как применять эти способности. Оба сводятся к одной цифре от 1 до 9.
          Таблицу букв и порядок счёта читайте в статье <Link href="/zhurnal/numerologiya/osnovy-chisel-i-bukv/" className={link}>«Числа и буквы»</Link>.
        </p>
        <div className="mt-10">
          <NumberCalc birthMeanings={numberMeanings("chislo-rozhdeniya")} nameMeanings={numberMeanings("chislo-imeni")} />
        </div>
      </Wrap>
    </Shell>
  );
}
