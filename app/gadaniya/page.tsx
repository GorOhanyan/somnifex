import type { Metadata } from "next";
import Link from "next/link";
import Shell from "@/components/Shell";
import { PageHero } from "@/components/ui";
import { Wrap, PAL } from "@/components/journal/art";
import { articlesIn } from "@/components/journal/data";

export const metadata: Metadata = {
  title: "Гадания: по буквам, числа имени и рождения, важные годы",
  description: "Старые армянские гадания в русском переводе: предсказание по буквам, число рождения и число имени, важные годы жизни, физиогномика.",
};

const CARDS = [
  { href: "/gadaniya/po-bukvam/", title: "Гадание по буквам", text: "Выберите одну из тридцати шести букв и прочтите свой ответ.", cls: "bg-lapis text-bg", sub: "text-bg/80" },
  { href: "/gadaniya/chisla/", title: "Число рождения и число имени", text: "Посчитайте оба числа по таблице Пифагора в армянском варианте.", cls: "bg-ochre text-ink", sub: "text-ink/80" },
  { href: "/vazhnye-daty/", title: "Важные годы вашей жизни", text: "Старый способ найти годы значимых событий по году рождения.", cls: "bg-candle text-on-accent", sub: "text-on-accent/85" },
  { href: "/imena/", title: "Значение имён", text: "Происхождение и смысл почти полутора тысяч имён.", cls: "bg-ink text-bg", sub: "text-bg/75" },
];

export default function Page() {
  const phys = articlesIn("armyanskie-tradicii").filter((a) => a.slug.startsWith("fizionomika"));
  return (
    <Shell lang="ru">
      <PageHero
        title="Гадания"
        lead="Народные способы узнать свою судьбу, собранные из старых армянских книг. Относитесь к ним как к наследию и поводу для размышления, а не как к приговору."
        visual={
          <svg viewBox="0 0 400 300" className="w-full" aria-hidden>
            <rect width="400" height="300" fill={PAL.paper2} />
            {[0, 1, 2, 3].map((i) => <circle key={i} cx={70 + i * 87} cy={i % 2 ? 200 : 100} r="40" fill={[PAL.lapis, PAL.ochre, PAL.cinnabar, PAL.ink][i]} />)}
          </svg>
        }
      />
      <Wrap>
        <ul className="grid gap-1 sm:grid-cols-2">
          {CARDS.map((c) => (
            <li key={c.href}>
              <Link href={c.href} className={`flex h-full min-h-48 flex-col p-6 transition-opacity duration-150 hover:opacity-90 md:p-8 ${c.cls}`}>
                <span className="font-display text-[clamp(22px,2.2vw,28px)] leading-[1.15] font-medium">{c.title}</span>
                <span className={`mt-3 max-w-[40ch] text-[16px] ${c.sub}`}>{c.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Wrap>
      <Wrap className="py-16 md:py-20">
        <h2 className="mb-8 font-display text-[clamp(24px,2.6vw,34px)] leading-[1.15] font-medium">Физиогномика: характер по чертам лица</h2>
        <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
          {phys.map((a) => (
            <li key={a.slug}>
              <Link href={`/zhurnal/${a.rubric}/${a.slug}/`} className="flex min-h-14 items-center bg-raised px-4 text-[16px] font-medium transition-colors duration-150 hover:bg-ink hover:text-bg">
                {a.title.replace(/^Физиогномика: /, "")}
              </Link>
            </li>
          ))}
        </ul>
      </Wrap>
    </Shell>
  );
}
