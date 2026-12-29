"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import Glyph from "./Glyph";
import SignTile from "./SignTile";
import { EL_BG, EL_OF } from "./elements";
import { btnPrimary } from "@/components/ui";
import type { SignSlug } from "./data";

const ORDER: SignSlug[] = ["oven", "telec", "bliznecy", "rak", "lev", "deva", "vesy", "skorpion", "strelec", "kozerog", "vodolei", "ryby"];

function Pick({ title, value, onChange, names }: { title: string; value: SignSlug | null; onChange: (s: SignSlug) => void; names: Record<string, string> }) {
  return (
    <fieldset>
      <legend className="mb-3 font-display text-[18px] font-medium">{title}</legend>
      <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
        {ORDER.map((s) => {
          const on = value === s;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(s)}
              className={`flex h-[84px] flex-col items-center justify-center gap-1.5 text-[14px] font-medium transition-colors duration-150 ${
                on ? `${EL_BG[EL_OF[s]]} outline outline-2 outline-offset-2 outline-ink` : "bg-raised text-ink hover:bg-ink hover:text-bg"
              }`}
            >
              <Glyph slug={s} className="size-7" />
              {names[s]}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function PairPicker({ names }: { names: Record<string, string> }) {
  const router = useRouter();
  const [a, setA] = useState<SignSlug | null>(null);
  const [b, setB] = useState<SignSlug | null>(null);
  const go = () => {
    if (!a || !b) return;
    const [x, y] = ORDER.indexOf(a) <= ORDER.indexOf(b) ? [a, b] : [b, a];
    router.push(`/goroskop/sovmestimost/${x}-${y}/`);
  };
  return (
    <div className="space-y-10">
      <div className="grid gap-10 md:grid-cols-2">
        <Pick title="Первый знак" value={a} onChange={setA} names={names} />
        <Pick title="Второй знак" value={b} onChange={setB} names={names} />
      </div>
      <div className="flex flex-wrap items-center gap-5 border-t-2 border-ink pt-6">
        <div className="flex items-center gap-3" aria-live="polite">
          {a ? <SignTile slug={a} className="size-14" /> : <span className="size-14 rounded-2xl bg-raised" />}
          <span className="text-ink-3">и</span>
          {b ? <SignTile slug={b} className="size-14" /> : <span className="size-14 rounded-2xl bg-raised" />}
        </div>
        <button type="button" disabled={!a || !b} onClick={go} className={`${btnPrimary} disabled:cursor-not-allowed`}>
          Узнать совместимость
          <ArrowRight className="size-5" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
