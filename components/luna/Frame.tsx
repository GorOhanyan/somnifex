import Shell from "@/components/Shell";
import { LunaNav } from "./LunaNav";

/** Общая рамка страниц раздела «Луна»: подменю, заголовок, вводный абзац. full — дети сами управляют шириной (полосы). */
export function LunaFrame({ title, lead, children, wide = true, full = false, visual }: { title: string; lead?: string; children: React.ReactNode; wide?: boolean; full?: boolean; visual?: React.ReactNode }) {
  const box = "mx-auto max-w-[1320px] px-4 sm:px-6";
  return (
    <Shell lang="ru">
      <div className={`${box} pt-6 md:pt-8`}>
        <LunaNav />
        <header className={`mt-8 grid items-center gap-8 pb-8 md:mt-12 md:pb-12 ${visual ? "md:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]" : ""}`}>
          <div className="rise max-w-[760px]">
            <h1 className="font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium text-balance">{title}</h1>
            {lead && <p className="mt-5 max-w-[60ch] text-[17px] leading-[1.5] text-ink-2">{lead}</p>}
          </div>
          {visual && <div className="fade flex justify-start md:justify-center">{visual}</div>}
        </header>
      </div>
      {full ? children : <div className={`${box} pb-16`}>{wide ? children : <div className="max-w-[720px]">{children}</div>}</div>}
    </Shell>
  );
}
