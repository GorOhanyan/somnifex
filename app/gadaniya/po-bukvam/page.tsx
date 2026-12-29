import type { Metadata } from "next";
import Link from "next/link";
import Shell from "@/components/Shell";
import { Wrap, crumb } from "@/components/journal/art";
import Fortune from "@/components/journal/Fortune";
import { fortune } from "@/components/journal/data";

export const metadata: Metadata = {
  title: "Гадание по буквам армянского алфавита",
  description: "Старое армянское предсказание судьбы: выберите букву и прочтите ответ из книги гаданий.",
};

export default function Page() {
  const f = fortune();
  return (
    <Shell lang="ru">
      <Wrap className="pt-8 pb-20 md:pt-12">
        <nav><Link href="/gadaniya/" className={crumb}>Гадания</Link></nav>
        <h1 className="rise mt-6 font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium">Гадание по буквам</h1>
        <p className="mt-5 max-w-[60ch] text-[18px] leading-[1.5] text-ink-2">{f.intro}</p>
        <div className="mt-10"><Fortune letters={f.letters} /></div>
      </Wrap>
    </Shell>
  );
}
