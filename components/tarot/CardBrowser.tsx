"use client";
import { useEffect, useState } from "react";
import { CardGrid, type CardLite } from "./CardGrid";

export interface BrowseCard extends CardLite {
  arcana: "major" | "minor";
  suit: string | null;
}
interface Group {
  slug: string;
  name: string;
  note: string;
}

/** 78 cards with filters: all / major / four suits. #suit in the URL preselects a filter. */
export default function CardBrowser({ cards, groups }: { cards: BrowseCard[]; groups: Group[] }) {
  const [f, setF] = useState("all");

  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (groups.some((g) => g.slug === h)) setF(h);
  }, [groups]);

  const chip = (on: boolean) =>
    `inline-flex min-h-11 items-center rounded-full border-2 border-ink px-4 text-[15px] font-medium transition-colors duration-150 ${on ? "bg-ink text-bg" : "text-ink hover:bg-ink hover:text-bg"}`;
  const shown = groups.filter((g) => f === "all" || f === g.slug);

  return (
    <div>
      <div role="group" aria-label="Фильтр карт" className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={f === "all"} className={chip(f === "all")} onClick={() => setF("all")}>
          Все 78
        </button>
        {groups.map((g) => (
          <button key={g.slug} type="button" aria-pressed={f === g.slug} className={chip(f === g.slug)} onClick={() => setF(g.slug)}>
            {g.name}
          </button>
        ))}
      </div>
      {shown.map((g) => {
        const list = cards.filter((c) => (g.slug === "major" ? c.arcana === "major" : c.suit === g.slug));
        return (
          <section key={g.slug} id={g.slug} className="mt-12 scroll-mt-24">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
              <h2 className="font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">{g.name}</h2>
              <p className="text-[16px] text-ink-2">{g.note}</p>
            </div>
            <CardGrid cards={list} />
          </section>
        );
      })}
    </div>
  );
}
