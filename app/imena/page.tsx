import type { Metadata } from "next";
import Shell from "@/components/Shell";
import { PageHero } from "@/components/ui";
import { Wrap, PAL } from "@/components/journal/art";
import NameIndex, { type NameRow } from "@/components/journal/NameIndex";
import Prose from "@/components/journal/Prose";
import { mdToHtml } from "@/lib/markdown";
import { names, readSection } from "@/components/journal/data";
import { approvedNames } from "@/components/journal/aiNames";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "Значение имён: происхождение, смысл и характер",
  description: "Справочник мужских и женских имён со всего мира: происхождение, язык-источник, значение и характер.",
};

export default async function Page() {
  const base = names();
  const extra = (await approvedNames()).filter((a) => !base.some((b) => b.slug === a.slug));
  const all = [...base.map((n) => ({ slug: n.slug, name: n.name, hy: n.hy, gender: n.gender, letter: n.letter })), ...extra.map((n) => ({ ...n, hy: "" }))];
  const rows: NameRow[] = all.map((n) => [n.slug, n.name, n.hy, n.gender, n.letter]);
  const letters = [...new Set(all.map((n) => n.letter))].sort((a, b) => a.localeCompare(b, "ru"));
  return (
    <Shell lang="ru">
      <PageHero
        title="Значение имён"
        lead={`${all.length} имён с происхождением и смыслом. Справочник пополняется именами со всего мира.`}
        visual={
          <svg viewBox="0 0 400 300" className="w-full" aria-hidden>
            <rect width="400" height="300" fill={PAL.paper2} />
            <circle cx="120" cy="150" r="90" fill={PAL.lapis} />
            <circle cx="280" cy="150" r="90" fill={PAL.cinnabar} />
            <path d="M200 66A90 90 0 0 1 200 234A90 90 0 0 1 200 66Z" fill={PAL.ochre} />
          </svg>
        }
      />
      <Wrap className="pb-20">
        <NameIndex rows={rows} letters={letters} />
        <div className="mt-16 border-t-2 border-ink pt-10">
          <Prose html={mdToHtml(readSection("names-intro.md"), () => null)} />
        </div>
      </Wrap>
    </Shell>
  );
}
