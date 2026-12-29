import type { Metadata } from "next";
import { LunaFrame } from "@/components/luna/Frame";
import { TodayView } from "@/components/luna/TodayView";

export const metadata: Metadata = {
  title: "Луна сегодня: фаза, лунный день, Луна в знаке",
  description: "Фаза Луны, лунный день, знак Луны и интервалы Луны без курса на сегодня. Расчёт по вашему городу.",
};

export default function Page() {
  return (
    <LunaFrame full title="Луна сегодня" lead="Фаза, лунный день, знак Луны и Луна без курса. Расчёт идёт по восходу Луны в выбранном городе.">
      <TodayView />
    </LunaFrame>
  );
}
