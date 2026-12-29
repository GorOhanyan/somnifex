import type { Metadata } from "next";
import Shell from "@/components/Shell";
import { PageHero } from "@/components/ui";
import { Wrap, PAL } from "@/components/journal/art";
import DatesCalc from "@/components/journal/DatesCalc";
import Prose from "@/components/journal/Prose";
import { readSection } from "@/components/journal/data";
import { mdToHtml } from "@/lib/markdown";

export const metadata: Metadata = {
  title: "Важные годы вашей жизни: расчёт по году рождения",
  description: "Старый армянский способ найти годы важных событий: к году прибавляют сумму его цифр и повторяют.",
};

export default function Page() {
  return (
    <Shell lang="ru">
      <PageHero
        title="Важные годы вашей жизни"
        lead="Введите год рождения, и мы найдём восемь ближайших важных годов по старому армянскому способу."
        visual={
          <svg viewBox="0 0 400 300" className="w-full" aria-hidden>
            <rect width="400" height="300" fill={PAL.ochre} />
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <circle key={i} cx={50 + i * 43} cy={230 - i * 24} r={10 + i * 4} fill={i === 5 ? PAL.cinnabar : i % 2 ? PAL.lapis : PAL.ink} />)}
          </svg>
        }
      >
        <DatesCalc />
      </PageHero>
      <Wrap className="pb-20">
        <div className="border-t-2 border-ink pt-10">
          <h2 className="mb-6 font-display text-[clamp(24px,2.6vw,34px)] leading-[1.15] font-medium">Как это считается</h2>
          <Prose html={mdToHtml(readSection("dates.md"), () => null)} />
        </div>
      </Wrap>
    </Shell>
  );
}
