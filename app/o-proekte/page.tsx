import type { Metadata } from "next";
import Shell from "@/components/Shell";
import { PageHero } from "@/components/ui";
import { Wrap, PAL } from "@/components/journal/art";
import Prose from "@/components/journal/Prose";
import { readSection } from "@/components/journal/data";
import { mdToHtml } from "@/lib/markdown";

export const metadata: Metadata = {
  title: "О проекте Somnifex",
  description: "Somnifex вырос из армянского сонника «Երազահան», старого печатного издания 1969 года, сохранившегося в семье автора. Источники и принципы переноса.",
};

export default function Page() {
  return (
    <Shell lang="ru">
      <PageHero
        title="О проекте Somnifex"
        lead="Сайт вырос из старого печатного сонника, который хранится в семье автора."
        visual={
          <svg viewBox="0 0 400 300" className="w-full" aria-hidden>
            <rect width="400" height="300" fill={PAL.paper2} />
            <path d="M40 300V150A80 80 0 0 1 200 150V300Z" fill={PAL.ochre} />
            <path d="M200 300V150A80 80 0 0 1 360 150V300Z" fill={PAL.lapis} />
            <circle cx="200" cy="70" r="26" fill={PAL.cinnabar} />
          </svg>
        }
      />
      <Wrap className="pb-20">
        <div className="border-t-2 border-ink pt-10 md:pl-[8.33%]">
          <Prose html={mdToHtml(readSection("about.md"), () => null)} />
        </div>
      </Wrap>
    </Shell>
  );
}
