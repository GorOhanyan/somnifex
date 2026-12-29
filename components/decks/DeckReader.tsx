"use client";
import Link from "next/link";
import { RotateCcw, Shuffle, Sparkles } from "lucide-react";
import { useState } from "react";
import { mdToHtml } from "@/lib/markdown";
import { btnPrimary, btnSecondary } from "@/components/ui";
import type { Spread } from "@/components/tarot/data";
import DeckFace, { DeckBack } from "./DeckFace";
import { cardHref, FAMILY, type Deck, type DeckCard } from "./types";

type Pick = { slug: string; reversed: boolean };
type AiState = "idle" | "loading" | "done" | "nokey" | "error";
export type ReaderDeck = Pick_<Deck, "slug" | "name" | "family" | "palette" | "reversals">;
type Pick_<T, K extends keyof T> = { [P in K]: T[P] };

/** Card placement per spread; spreads not listed fall back to a row of three. */
const LAYOUT: Record<string, { wrap: string; slots: string[] }> = {
  "karta-dnya": { wrap: "mx-auto w-44 sm:w-52", slots: [""] },
  "da-ili-net": { wrap: "mx-auto w-44 sm:w-52", slots: [""] },
  "tri-karty": { wrap: "mx-auto grid max-w-[560px] grid-cols-3 gap-2 sm:gap-4", slots: [] },
  "keltskiy-krest": {
    wrap: "mx-auto grid max-w-[360px] grid-cols-3 gap-x-2 gap-y-4 md:max-w-[620px] md:grid-cols-4 md:gap-x-4 md:gap-y-5",
    slots: [
      "md:col-start-2 md:row-start-2",
      "md:col-start-2 md:row-start-2 md:z-10 md:rotate-90 md:scale-[0.72] md:self-center",
      "md:col-start-2 md:row-start-3",
      "md:col-start-1 md:row-start-2",
      "md:col-start-2 md:row-start-1",
      "md:col-start-3 md:row-start-2",
      "md:col-start-4 md:row-start-4",
      "md:col-start-4 md:row-start-3",
      "md:col-start-4 md:row-start-2",
      "md:col-start-4 md:row-start-1",
    ],
  },
  otnosheniya: {
    wrap: "mx-auto grid max-w-[520px] grid-cols-3 gap-x-2 gap-y-4 sm:gap-x-4",
    slots: ["col-start-1 row-start-1", "col-start-3 row-start-1", "col-start-2 row-start-1", "col-start-2 row-start-2", "col-start-1 row-start-2", "col-start-3 row-start-2", "col-start-2 row-start-3"],
  },
  krest: {
    wrap: "mx-auto grid max-w-[480px] grid-cols-3 gap-x-2 gap-y-4 sm:gap-x-4",
    slots: ["col-start-2 row-start-2", "col-start-1 row-start-2", "col-start-3 row-start-2", "col-start-2 row-start-1", "col-start-2 row-start-3"],
  },
  "pyat-kart": { wrap: "mx-auto grid max-w-[760px] grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-4", slots: [] },
  kvadrat: { wrap: "mx-auto grid max-w-[520px] grid-cols-3 gap-2 sm:gap-4", slots: [] },
};

function randInt(n: number): number {
  const buf = new Uint32Array(1);
  const lim = Math.floor(0x100000000 / n) * n;
  do crypto.getRandomValues(buf);
  while (buf[0] >= lim);
  return buf[0] % n;
}

function draw(cards: DeckCard[], n: number, reversals: boolean): Pick[] {
  const a = [...cards];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n).map((c) => ({ slug: c.slug, reversed: reversals && !!c.reversed.trim() && randInt(100) < 30 }));
}

function yesNo(c: DeckCard | undefined, reversed: boolean): string {
  if (!c?.yes_no) return "";
  if (!reversed) return c.yes_no;
  const flip: Record<string, string> = { да: "нет", нет: "да", "скорее да": "скорее нет", "скорее нет": "скорее да" };
  return flip[c.yes_no] ?? c.yes_no;
}

function Flip({ deck, card, reversed, open, delay }: { deck: ReaderDeck; card: DeckCard; reversed: boolean; open: boolean; delay: number }) {
  return (
    <div className="[perspective:900px]">
      <div
        className="relative transition-transform duration-[600ms] ease-out [transform-style:preserve-3d] motion-reduce:transition-none"
        style={{ transform: open ? "rotateY(180deg)" : "none", transitionDelay: `${delay}ms` }}
      >
        <div className="[backface-visibility:hidden]">
          <DeckBack look={deck} />
        </div>
        <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]">
          <DeckFace look={deck} card={card} reversed={reversed} />
        </div>
      </div>
    </div>
  );
}

/** Spread reader for any deck: draw, flip, meanings per position, AI reading through /api/tarot/reading. */
export default function DeckReader({ deck, cards, spread }: { deck: ReaderDeck; cards: DeckCard[]; spread: Spread }) {
  const [question, setQuestion] = useState("");
  const [picks, setPicks] = useState<Pick[] | null>(null);
  const [open, setOpen] = useState(false);
  const [ai, setAi] = useState<AiState>("idle");
  const [aiText, setAiText] = useState("");
  const n = Math.min(spread.positions.length, cards.length);
  const layout = LAYOUT[spread.slug] ?? LAYOUT["tri-karty"];
  const bySlug = Object.fromEntries(cards.map((c) => [c.slug, c]));
  const thing = FAMILY[deck.family].thing;
  const runes = deck.family === "runes";

  function shuffle() {
    setOpen(false);
    setAi("idle");
    setAiText("");
    setPicks(draw(cards, n, deck.reversals));
    setTimeout(() => setOpen(true), 500);
  }

  function reset() {
    setPicks(null);
    setOpen(false);
    setAi("idle");
    setAiText("");
  }

  async function interpret() {
    if (!picks || ai === "loading") return;
    setAi("loading");
    setAiText("");
    try {
      const res = await fetch("/api/tarot/reading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deck: deck.slug, spread: spread.slug, question, cards: picks }),
      });
      if (res.status === 503) return setAi("nokey");
      if (!res.ok || !res.body) throw new Error(String(res.status));
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const d = line.slice(5).trim();
          if (!d || d === "[DONE]") continue;
          try {
            const delta = JSON.parse(d).choices?.[0]?.delta?.content;
            if (delta) setAiText((t) => t + delta);
          } catch {}
        }
      }
      setAi("done");
    } catch {
      setAi("error");
    }
  }

  const answer = spread.slug === "da-ili-net" && picks ? yesNo(bySlug[picks[0].slug], picks[0].reversed) : "";
  const who = runes ? "Рунолог" : deck.family === "oracle" ? "Толкователь" : "Таролог";
  return (
    <div>
      {!picks && (
        <form
          className="mx-auto max-w-[560px]"
          onSubmit={(e) => {
            e.preventDefault();
            shuffle();
          }}
        >
          {spread.slug !== "karta-dnya" && (
            <>
              <label htmlFor="q" className="text-[15px] font-medium">
                Ваш вопрос
              </label>
              <textarea
                id="q"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                rows={3}
                maxLength={500}
                placeholder={spread.slug === "da-ili-net" ? "Вопрос, на который можно ответить «да» или «нет»" : "Что вас волнует, коротко и своими словами"}
                className="mt-2 block w-full resize-none rounded-2xl border-2 border-ink bg-card px-4 py-3 text-[16px] leading-6 text-ink outline-none placeholder:text-ink-3 focus:shadow-[0_0_0_4px_var(--ochre)]"
              />
              <p className="mt-2 text-[14px] text-ink-2">Вопрос необязателен, но с ним толкование точнее.</p>
            </>
          )}
          <button className={`${btnPrimary} mt-6 w-full sm:w-auto`}>
            <Shuffle className="size-[18px]" strokeWidth={2} />
            {runes ? "Перемешать и вытянуть руны" : "Перемешать и вытянуть"}
          </button>
        </form>
      )}

      {picks && (
        <>
          <div className="rise bg-raised px-3 py-8 sm:px-8 md:py-12">
            <div className={layout.wrap}>
              {picks.map((p, i) => (
                <div key={p.slug} className={`flex flex-col items-center gap-2 ${layout.slots[i] ?? ""}`}>
                  <div className="w-full">
                    <Flip deck={deck} card={bySlug[p.slug]} reversed={p.reversed} open={open} delay={i * 120} />
                  </div>
                  {n > 1 && (
                    <span className={`text-center text-[14px] leading-[1.25] font-medium ${i === 1 && spread.slug === "keltskiy-krest" ? "md:hidden" : ""}`}>
                      {i + 1}. {spread.positions[i].name}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {!open && <p className="mt-6 text-center text-[16px] text-ink-2">{runes ? "Руны ложатся…" : "Карты ложатся…"}</p>}

          {open && (
            <div className="rise mx-auto mt-12 max-w-[820px] md:mt-16">
              {answer && (
                <p className={`mb-10 inline-block rounded-full px-8 py-3 font-display text-[clamp(26px,3vw,40px)] leading-tight font-medium ${answer.endsWith("нет") ? "bg-ink text-bg" : answer.endsWith("да") ? "bg-lapis text-bg" : "bg-ochre text-ink"}`}>
                  Ответ: {answer}
                </p>
              )}
              <ol className="flex flex-col">
                {picks.map((p, i) => {
                  const c = bySlug[p.slug];
                  const text = p.reversed && c.reversed ? c.reversed : c.upright;
                  return (
                    <li key={p.slug} className="grid grid-cols-[88px_minmax(0,1fr)] gap-5 border-t-2 border-ink py-8 sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-8">
                      <DeckFace look={deck} card={c} reversed={p.reversed} className="self-start" />
                      <div>
                        <p className="text-[15px] font-medium text-ink-2">
                          {i + 1}. {spread.positions[i].name}
                        </p>
                        <h3 className="mt-1 font-display text-[clamp(20px,2vw,26px)] leading-[1.2] font-medium">
                          <Link href={cardHref(deck, c.slug)} className="underline decoration-2 decoration-transparent underline-offset-4 transition-colors duration-150 hover:decoration-candle">
                            {c.name}
                          </Link>
                        </h3>
                        <p className="mt-1 text-[15px] text-ink-2">
                          {deck.reversals ? (p.reversed ? "Перевёрнутая" : "Прямая") : ""}
                          {deck.reversals && c.keywords.length > 0 ? ", " : ""}
                          {c.keywords.join(", ")}
                        </p>
                        {text && <div className="prose-dream mt-3 !text-[16px] !leading-[1.55]" dangerouslySetInnerHTML={{ __html: mdToHtml(text, () => null) }} />}
                        {c.advice && <p className="mt-3 text-[16px] leading-[1.5]"><span className="font-semibold">Совет.</span> {c.advice}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>

              <div className="mt-8 rounded-3xl border-2 border-ink bg-card p-6 md:p-8">
                <h3 className="font-display text-[22px] leading-[1.2] font-medium">Толкование: {who.toLowerCase()}</h3>
                {ai === "idle" && (
                  <>
                    <p className="mt-2 max-w-[56ch] text-[16px] leading-[1.5] text-ink-2">
                      ИИ свяжет выпавшие {thing[1]}, их позиции и ваш вопрос в один разбор.
                    </p>
                    <button onClick={interpret} className={`${btnPrimary} mt-5 w-full sm:w-auto`}>
                      <Sparkles className="size-[18px]" strokeWidth={2} />
                      Получить толкование
                    </button>
                  </>
                )}
                {ai === "loading" && !aiText && <p className="mt-3 text-[16px] text-ink-2">{who} смотрит расклад…</p>}
                {aiText && <div className="prose-dream prose-chat mt-4 !text-[16px]" dangerouslySetInnerHTML={{ __html: mdToHtml(aiText, () => null) }} />}
                {aiText && ai !== "loading" && <p className="mt-3 text-[13px] text-ink-3">Ответ создан искусственным интеллектом. Это не совет специалиста</p>}
                {ai === "nokey" && <p className="mt-3 text-[16px] leading-[1.5] text-ink-2">Толкование от ИИ сейчас недоступно. Значения выше даны по традиции этой системы.</p>}
                {ai === "error" && <p className="mt-3 text-[16px] leading-[1.5] text-ink-2">Не удалось получить толкование. Попробуйте ещё раз чуть позже.</p>}
              </div>

              <button onClick={reset} className={`${btnSecondary} mt-8 w-full sm:w-auto`}>
                <RotateCcw className="size-[18px]" strokeWidth={2} />
                Новый расклад
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
