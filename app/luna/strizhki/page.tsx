import type { Metadata } from "next";
import { LunaFrame } from "@/components/luna/Frame";
import { RatedMonth } from "@/components/luna/RatedMonth";

export const metadata: Metadata = {
  title: "Лунный календарь стрижек на месяц",
  description: "Благоприятные и неблагоприятные дни для стрижки по Луне: знак Луны, лунный день, фаза и Луна без курса.",
};

export default function Page() {
  return (
    <LunaFrame title="Календарь стрижек" lead="На растущей Луне волосы после стрижки растут быстрее, на убывающей медленнее. Оценка дня учитывает знак Луны, лунный день, Луну без курса, новолуние, полнолуние и затмения.">
      <RatedMonth kind="haircut" />
      <section className="mt-16 max-w-[720px] text-[16px] leading-[1.7] text-ink-2">
        <h2 className="mb-3 font-display text-[clamp(22px,2.4vw,30px)] font-medium text-ink">Как считается оценка</h2>
        <p>
          Каждому знаку Луны присвоен балл: Телец и Лев дают максимум, Дева, Весы и Козерог чуть меньше, Овен, Рак, Скорпион, Водолей и Рыбы снижают оценку. Лунные дни 9, 15, 19, 23 и 29 традиционно неблагоприятны и всегда дают «неблагоприятно». Новолуние, полнолуние, затмение и интервал Луны без курса понижают оценку. Это народная лунная традиция, а не медицинская рекомендация.
        </p>
      </section>
    </LunaFrame>
  );
}
