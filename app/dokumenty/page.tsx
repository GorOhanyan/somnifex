import type { Metadata } from "next";
import Link from "next/link";
import Shell from "@/components/Shell";
import { PageHero } from "@/components/ui";
import { Wrap } from "@/components/journal/art";
import { DOCS, EDITION, getOperator } from "@/lib/legal";

export const revalidate = 60;
export const metadata: Metadata = { title: "Документы", description: "Политика конфиденциальности, согласие на обработку данных, пользовательское соглашение и политика cookie Somnifex." };

export default async function Page() {
  const op = await getOperator();
  const rows = [
    ["Владелец сайта и оператор данных", op.operator],
    ["ИНН, ОГРН", op.inn],
    ["Адрес для писем", op.address],
    ["Почта", op.email],
  ].filter(([, v]) => v);
  return (
    <Shell lang="ru">
      <div className="[&>section]:md:grid-cols-1 [&>section]:md:pb-10">
        <PageHero title="Документы" lead={`Действуют в редакции от ${EDITION}`} />
      </div>
      <Wrap className="pb-20">
        <ul className="grid gap-px overflow-hidden rounded-3xl bg-ink/10 md:grid-cols-2">
          {DOCS.map((d) => (
            <li key={d.slug} className="bg-raised">
              <Link href={`/dokumenty/${d.slug}/`} className="block h-full p-6 transition-colors hover:bg-bg sm:p-8">
                <h2 className="font-display text-[22px] leading-tight font-medium">{d.title}</h2>
                <p className="mt-2 text-[15px] leading-[1.5] text-ink-2">{d.lead}</p>
              </Link>
            </li>
          ))}
        </ul>
        {rows.length > 0 && (
          <section className="mt-12 max-w-[64ch]">
            <h2 className="font-display text-[22px] font-medium">Сведения о владельце</h2>
            <dl className="mt-4 grid gap-3 text-[16px] sm:grid-cols-[minmax(0,14em)_minmax(0,1fr)]">
              {rows.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-ink-3">{k}</dt>
                  <dd className="[overflow-wrap:anywhere]">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </Wrap>
    </Shell>
  );
}
