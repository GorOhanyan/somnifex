"use client";
import { useState } from "react";

const ORDER = ["Ա","Բ","Գ","Դ","Ե","Զ","Է","Ը","Թ","Ժ","Ի","Լ","Խ","Ծ","Կ","Հ","Ձ","Ղ","Ճ","Մ","Յ","Ն","Շ","Ո","Չ","Պ","Ջ","Ռ","Ս","Վ","Տ","Ր","Ց","ՈՒ","Փ","Ք"];
// circle fill / letter colour pairs
const TONES = [
  ["var(--lapis)", "var(--bg)"],
  ["var(--ochre)", "var(--text)"],
  ["var(--candle)", "var(--on-accent)"],
  ["var(--text)", "var(--bg)"],
] as const;

export default function Fortune({ letters }: { letters: { letter: string; text: string }[] }) {
  const [sel, setSel] = useState<string | null>(null);
  const sorted = [...letters].sort((a, b) => ORDER.indexOf(a.letter) - ORDER.indexOf(b.letter));
  const idx = sorted.findIndex((l) => l.letter === sel);
  const cur = idx >= 0 ? sorted[idx] : null;
  const tone = TONES[(idx < 0 ? 0 : idx + Math.floor(idx / 6)) % 4];
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="grid grid-cols-6 gap-2 sm:gap-3" role="group" aria-label="Буквы армянского алфавита">
        {sorted.map((l, i) => {
          const [bg, fg] = TONES[(i + Math.floor(i / 6)) % 4];
          const on = sel === l.letter;
          return (
            <button
              key={l.letter}
              type="button"
              onClick={() => setSel(l.letter)}
              aria-pressed={on}
              style={on ? undefined : { background: bg, color: fg }}
              className={`grid aspect-square min-h-11 place-items-center rounded-full font-display text-[clamp(18px,2.4vw,28px)] transition-colors duration-150 ${
                on ? "border-4 border-ink bg-card text-ink" : "border-4 border-transparent hover:border-ink"
              }`}
            >
              {l.letter}
            </button>
          );
        })}
      </div>
      <div aria-live="polite" className="lg:sticky lg:top-24">
        {cur ? (
          <div className="rise overflow-hidden rounded-3xl border-2 border-ink bg-card">
            <div className="flex items-center gap-5 p-6">
              <span style={{ background: tone[0], color: tone[1] }} className="grid size-24 shrink-0 place-items-center rounded-full font-display text-[44px] leading-none">{cur.letter}</span>
              <span className="text-[15px] text-ink-2">Ваш ответ</span>
            </div>
            <p className="px-6 pb-8 text-[19px] leading-[1.55] text-ink">{cur.text}</p>
          </div>
        ) : (
          <div className="rounded-3xl bg-raised p-8">
            <svg viewBox="0 0 120 60" className="mb-5 w-32" aria-hidden>
              <path d="M0 60A30 30 0 0 1 60 60Z" fill="var(--ochre)" /><circle cx="90" cy="30" r="30" fill="var(--lapis)" />
            </svg>
            <p className="text-[17px] text-ink-2">Выберите круг с буквой, чтобы прочитать ответ.</p>
          </div>
        )}
      </div>
    </div>
  );
}
