"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { mdToHtml, mdToPlain } from "@/lib/markdown";
import { CardFace } from "./CardFace";
import { visitorId } from "./visitor";
import type { Card } from "./data";

/** Card of the day in a lapis arch (concept B). The page supplies the band behind it. */
export default function CardOfDay({ full = false }: { full?: boolean }) {
  const [card, setCard] = useState<Card | null>(null);
  const [date, setDate] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch(`/api/tarot/card-of-day?seed=${encodeURIComponent(visitorId())}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        setCard(d.card);
        setDate(d.date);
      })
      .catch(() => setFailed(true));
  }, []);

  const when = date ? new Date(date + "T12:00:00").toLocaleDateString("ru-RU", { day: "numeric", month: "long" }) : "";

  return (
    <div className="grid items-end gap-8 sm:grid-cols-[minmax(0,300px)_minmax(0,1fr)] md:gap-14">
      <div className="mx-auto w-full max-w-[260px] sm:max-w-none">
        {card ? (
          <div className="rise">
            <CardFace slug={card.slug} name={card.name} arch tone="var(--lapis)" priority />
          </div>
        ) : (
          <div className="aspect-[300/470] w-full rounded-t-full bg-lapis" aria-hidden />
        )}
      </div>
      <div className="min-h-40 pb-2">
        {card ? (
          <div className="rise">
            <p className="text-[15px] font-medium text-ink-2">Карта дня, {when}</p>
            <h2 className="mt-2 font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">{card.name}</h2>
            {card.keywords.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2">
                {card.keywords.map((k) => (
                  <li key={k} className="inline-flex min-h-9 items-center rounded-full border-2 border-ink px-4 text-[15px] font-medium">
                    {k}
                  </li>
                ))}
              </ul>
            )}
            {card.advice ? (
              full ? (
                <div className="prose-dream mt-6 max-w-[60ch]" dangerouslySetInnerHTML={{ __html: mdToHtml(card.advice, () => null) }} />
              ) : (
                <p className="mt-5 max-w-[56ch] text-[17px] leading-[1.5] text-ink-2">{mdToPlain(card.advice).slice(0, 260)}</p>
              )
            ) : null}
            <Link
              href={`/taro/karty/${card.slug}/`}
              className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-ink px-6 text-[16px] font-semibold transition-colors duration-150 hover:bg-ink hover:text-bg"
            >
              Значение карты
              <ArrowRight className="size-[18px]" strokeWidth={2} />
            </Link>
          </div>
        ) : failed ? (
          <p className="text-[16px] text-ink-2">Не удалось получить карту дня. Обновите страницу позже.</p>
        ) : (
          <p className="text-[16px] text-ink-2">Достаём карту…</p>
        )}
      </div>
    </div>
  );
}
