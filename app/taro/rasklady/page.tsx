import type { Metadata } from "next";
import Shell from "@/components/Shell";
import { PageHero, Section } from "@/components/ui";
import { Crumbs, SpreadList } from "@/components/tarot/Parts";

export const metadata: Metadata = {
  title: "Расклады Таро онлайн",
  description: "Расклады Таро с толкованием: да или нет, три карты, кельтский крест, расклад на отношения.",
};

export default function Page() {
  return (
    <Shell lang="ru">
      <div className="mx-auto max-w-[1320px] px-4 pt-6 sm:px-6">
        <Crumbs items={[{ label: "Расклады" }]} />
      </div>
      <PageHero title="Расклады" lead="Выберите расклад по вопросу: на каждом плитка показывает, как лягут карты." />
      <Section className="-mt-8 md:-mt-12">
        <SpreadList />
      </Section>
    </Shell>
  );
}
