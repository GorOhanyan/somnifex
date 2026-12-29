import type { Metadata } from "next";
import { LunaFrame } from "@/components/luna/Frame";
import { BirthdayForm } from "@/components/luna/BirthdayForm";

export const metadata: Metadata = {
  title: "Лунный день рождения: узнайте свой лунный день",
  description: "Рассчитайте лунный день и фазу Луны в момент вашего рождения и прочитайте, что означает ваш лунный день.",
};

export default function Page() {
  return (
    <LunaFrame title="Лунный день рождения" lead="Лунный день начинается с восхода Луны, поэтому он зависит от места и времени рождения. Если времени нет, расчёт идёт на полдень.">
      <BirthdayForm />
    </LunaFrame>
  );
}
