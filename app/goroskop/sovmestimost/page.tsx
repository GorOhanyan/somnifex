import type { Metadata } from "next";
import Link from "next/link";
import Shell from "@/components/Shell";
import { Container } from "@/components/pages";
import PairPicker from "@/components/goroskop/PairPicker";
import { allSigns } from "@/components/goroskop/data";

export const metadata: Metadata = {
  title: "Совместимость знаков зодиака",
  description: "Выберите два знака зодиака и узнайте совместимость в любви, дружбе и браке. 78 сочетаний с подробным разбором.",
};

export default function Page() {
  const names = Object.fromEntries(allSigns().map((s) => [s.slug, s.name]));
  return (
    <Shell lang="ru">
      <Container className="pt-8 pb-16 md:pt-12">
        <nav className="mb-6 text-[14px] text-ink-2">
          <Link href="/goroskop/" className="underline decoration-2 underline-offset-4 transition-colors duration-150 hover:text-candle">Гороскопы</Link>
        </nav>
        <div className="rise max-w-[720px]">
          <h1 className="font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium">Совместимость знаков</h1>
          <p className="mt-5 mb-10 max-w-[46ch] text-[18px] leading-[1.5] text-ink-2">Выберите два знака, и мы покажем, как они ладят в любви, дружбе и браке.</p>
        </div>
        <PairPicker names={names} />
      </Container>
    </Shell>
  );
}
