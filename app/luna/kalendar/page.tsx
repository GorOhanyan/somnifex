import type { Metadata } from "next";
import { LunaFrame } from "@/components/luna/Frame";
import { CalendarView } from "@/components/luna/CalendarView";

export const metadata: Metadata = {
  title: "Лунный календарь на месяц: фазы Луны и лунные дни",
  description: "Лунный календарь с фазами Луны, лунными днями, знаком Луны, новолуниями, полнолуниями и затмениями. Выберите день, чтобы увидеть подробности.",
};

export default function Page() {
  return (
    <LunaFrame title="Лунный календарь" lead="Фазы Луны, лунные дни, знак Луны, новолуния, полнолуния и затмения по дням месяца.">
      <CalendarView />
    </LunaFrame>
  );
}
