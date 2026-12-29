"use client";
import Link from "next/link";
import { RotateCcw, Shuffle, Sparkles } from "lucide-react";
import { CardFace } from "./CardFace";
import { useRef, useState } from "react";
import { mdToHtml } from "@/lib/markdown";
import FlipCard from "./FlipCard";
import type { Card, Spread } from "./data";
import { btnPrimary, btnSecondary } from "@/components/ui";

interface Pick {
  slug: string;
  reversed: boolean;
}
type AiState = "idle" | "loading" | "done" | "nokey" | "error";

/** Placement of the cards (md and up for the Celtic cross; always for the others). */
const LAYOUT: Record<string, { wrap: string; slots: string[] }> = {
  "karta-dnya": { wrap: "mx-auto w-44 sm:w-52", slots: [""] },
  "da-ili-net": { wrap: "mx-auto w-44 sm:w-52", slots: [""] },
  "tri-karty": { wrap: "mx-auto grid max-w-[560px] grid-cols-3 gap-2 sm:gap-4", slots: ["", "", ""] },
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
    slots: [
      "col-start-1 row-start-1",
      "col-start-3 row-start-1",
      "col-start-2 row-start-1",
      "col-start-2 row-start-2",
      "col-start-1 row-start-2",
      "col-start-3 row-start-2",
      "col-start-2 row-start-3",
    ],
  },
};

function randInt(n: number): number {
  const buf = new Uint32Array(1);
  const lim = Math.floor(0x100000000 / n) * n;
  do crypto.getRandomValues(buf);
  while (buf[0] >= lim);
  return buf[0] % n;
}

function draw(slugs: string[], n: number): Pick[] {
  const a = [...slugs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n).map((slug) => ({ slug, reversed: randInt(100) < 30 }));
}

/** Yes/no answer of the card; a reversed card turns it over. */
function yesNo(c: Card | undefined, reversed: boolean): string {
  if (!c?.yes_no) return "";
  if (!reversed) return c.yes_no;
  return c.yes_no === "да" ? "нет" : c.yes_no === "нет" ? "да" : c.yes_no;
}

export default function SpreadReader({ spread, index }: { spread: Spread; index: { slug: string; name: string }[] }) {
  const [question, setQuestion] = useState("");
  const [picks, setPicks] = useState<Pick[] | null>(null);
  const [open, setOpen] = useState(false);
  const [cards, setCards] = useState<Record<string, Card>>({});
  const [ai, setAi] = useState<AiState>("idle");
  const [aiText, setAiText] = useState("");
  const loaded = useRef<Promise<Record<string, Card>> | null>(null);
  const n = spread.positions.length;
  const layout = LAYOUT[spread.slug] ?? { wrap: "mx-auto grid max-w-[520px] grid-cols-3 gap-3", slots: [] };
  const names = Object.fromEntries(index.map((c) => [c.slug, c.name]));

  function loadCards() {
    loaded.current ??= fetch("/api/tarot/cards")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { cards: Card[] }) => Object.fromEntries(d.cards.map((c) => [c.slug, c])))
      .catch(() => ({}));
    return loaded.current;
  }

  async function shuffle() {
    setOpen(false);
    setAi("idle");
    setAiText("");
    setPicks(draw(index.map((c) => c.slug), n));
    const [map] = await Promise.all([loadCards(), new Promise((r) => setTimeout(r, 700))]);
    setCards(map);
    setOpen(true);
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
        body: JSON.stringify({ spread: spread.slug, question, cards: picks }),
      });
      if (res.status === 503) {
        setAi("nokey");
        return;
      }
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

  const answer = spread.slug === "da-ili-net" && picks ? yesNo(cards[picks[0].slug], picks[0].reversed) : "";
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
              <p className="mt-2 text-[14px] text-ink-2">Вопрос необязателен, но с ним толкование точнее. Сосредоточьтесь и нажмите кнопку.</p>
            </>
          )}
          <button className={`${btnPrimary} mt-6 w-full sm:w-auto`}>
            <Shuffle className="size-[18px]" strokeWidth={2} />
            Перемешать и вытянуть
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
                    <FlipCard slug={p.slug} name={names[p.slug] ?? p.slug} reversed={p.reversed} open={open} delay={i * 140} />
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

          {!open && <p className="mt-6 text-center text-[16px] text-ink-2">Карты ложатся…</p>}

          {open && (
            <div className="rise mx-auto mt-12 max-w-[820px] md:mt-16">
              {answer && (
                <p className={`mb-10 inline-block rounded-full px-8 py-3 font-display text-[clamp(26px,3vw,40px)] leading-tight font-medium ${answer === "нет" ? "bg-ink text-bg" : answer === "да" ? "bg-lapis text-bg" : "bg-ochre text-ink"}`}>
                  Ответ карты: {answer}
                </p>
              )}
              <ol className="flex flex-col">
                {picks.map((p, i) => {
                  const c = cards[p.slug];
                  const text = c ? (p.reversed && c.reversed ? c.reversed : c.upright) : "";
                  return (
                    <li key={p.slug} className="grid grid-cols-[88px_minmax(0,1fr)] gap-5 border-t-2 border-ink py-8 sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-8">
                      <CardFace slug={p.slug} name={names[p.slug] ?? p.slug} reversed={p.reversed} className="self-start" />
                      <div>
                        <p className="text-[15px] font-medium text-ink-2">
                          {i + 1}. {spread.positions[i].name}
                        </p>
                        <h3 className="mt-1 font-display text-[clamp(20px,2vw,26px)] leading-[1.2] font-medium">
                          <Link href={`/taro/karty/${p.slug}/`} className="underline decoration-2 decoration-transparent underline-offset-4 transition-colors duration-150 hover:decoration-candle">
                            {names[p.slug] ?? p.slug}
                          </Link>
                        </h3>
                        <p className="mt-1 text-[15px] text-ink-2">
                          {p.reversed ? "Перевёрнутая" : "Прямая"}
                          {c && c.keywords.length > 0 ? `, ${c.keywords.join(", ")}` : ""}
                        </p>
                        {text && <div className="prose-dream mt-3 !text-[16px] !leading-[1.55]" dangerouslySetInnerHTML={{ __html: mdToHtml(text, () => null) }} />}
                      </div>
                    </li>
                  );
                })}
              </ol>

              <div className="mt-8 rounded-3xl border-2 border-ink bg-card p-6 md:p-8">
                <h3 className="font-display text-[22px] leading-[1.2] font-medium">Толкование таролога</h3>
                {ai === "idle" && (
                  <>
                    <p className="mt-2 max-w-[56ch] text-[16px] leading-[1.5] text-ink-2">
                      ИИ-таролог свяжет выпавшие карты, их позиции и ваш вопрос в один разбор.
                    </p>
                    <button onClick={interpret} className={`${btnPrimary} mt-5 w-full sm:w-auto`}>
                      <Sparkles className="size-[18px]" strokeWidth={2} />
                      Получить толкование
                    </button>
                  </>
                )}
                {ai === "loading" && !aiText && <p className="mt-3 text-[16px] text-ink-2">Таролог раскладывает карты…</p>}
                {aiText && <div className="prose-dream prose-chat mt-4 !text-[16px]" dangerouslySetInnerHTML={{ __html: mdToHtml(aiText, () => null) }} />}
                {aiText && ai !== "loading" && <p className="mt-3 text-[13px] text-ink-3">Ответ создан искусственным интеллектом. Это не совет специалиста</p>}
                {ai === "nokey" && (
                  <p className="mt-3 text-[16px] leading-[1.5] text-ink-2">Толкование от ИИ сейчас недоступно. Значения карт выше даны по классической трактовке.</p>
                )}
                {ai === "error" && (
                  <p className="mt-3 text-[16px] leading-[1.5] text-ink-2">Не удалось получить толкование. Попробуйте ещё раз чуть позже.</p>
                )}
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
