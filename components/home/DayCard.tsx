"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { link } from "../ui";
import { visitorId } from "../tarot/visitor";

type Card = { slug: string; name: string; keywords?: string[]; advice?: string };

const plain = (s: string) => s.replace(/[*_#>`]/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").trim();
const firstSentence = (s: string) => {
  const p = plain(s).split(/\n+/)[0] ?? "";
  const m = p.match(/^.{20,150}?[.!?…](?=\s|$)/);
  return m ? m[0] : p.slice(0, 140);
};

/** The visitor's card of the day in a lapis arch. Same card as on /taro/karta-dnya/. */
export default function DayCard() {
  const [card, setCard] = useState<Card | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch(`/api/tarot/card-of-day?seed=${encodeURIComponent(visitorId())}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => (d?.card?.slug ? setCard(d.card) : setFailed(true)))
      .catch(() => setFailed(true));
  }, []);

  return (
    <article className="mx-auto grid w-full max-w-[420px] grid-cols-[132px_minmax(0,1fr)] items-end gap-5 md:max-w-[250px] md:grid-cols-1 md:items-start md:gap-0">
      <Link href={card ? `/taro/karty/${card.slug}/` : "/taro/karta-dnya/"} aria-label={card ? `Карта дня: ${card.name}` : "Карта дня"} className="block overflow-hidden rounded-t-full bg-lapis px-[15%] pt-[19%]">
        <div className="aspect-[346/600] w-full border-[5px] border-b-0 border-bg bg-raised">
          {card ? (
            <Image src={`/tarot/${card.slug}.jpg`} alt={card.name} width={346} height={600} className="fade block h-full w-full object-cover object-top" />
          ) : (
            <svg viewBox="0 0 346 600" className="block h-full w-full" aria-hidden>
              <circle cx="173" cy="250" r="86" fill="var(--text)" />
              <path d="M173 164a86 86 0 0 1 0 172z" fill="var(--ochre)" />
            </svg>
          )}
        </div>
      </Link>
      <div className="md:pt-4">
        <p className="text-[14px] text-ink-2">Карта дня</p>
        <h2 className="mt-1 min-h-[1.2em] font-display text-[20px] leading-[1.2] font-medium md:text-[22px]">{card ? card.name : failed ? "Вытяните карту" : ""}</h2>
        <p className="mt-2 text-[16px] leading-[1.45]">
          {card ? (card.advice ? firstSentence(card.advice) : (card.keywords ?? []).slice(0, 4).join(", ")) : failed ? "Одна карта на сутки с толкованием и советом." : "Достаём карту"}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-5">
          {card && (
            <Link href={`/taro/karty/${card.slug}/`} className={`${link} inline-flex min-h-11 items-center`}>
              Значение карты
            </Link>
          )}
          <Link href="/taro/karta-dnya/" className={`${link} inline-flex min-h-11 items-center`}>
            {card ? "Подробнее" : "Карта дня"}
          </Link>
        </div>
      </div>
    </article>
  );
}
