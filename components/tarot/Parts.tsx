import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { allSpreads, spreadHref } from "./data";

export function Crumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Навигация" className="flex flex-wrap items-center gap-x-2 text-[15px] text-ink-2">
      <Link href="/taro/" className="inline-flex min-h-9 items-center underline decoration-2 underline-offset-4 decoration-transparent transition-colors duration-150 hover:decoration-ink">
        Таро
      </Link>
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-2">
          <span aria-hidden>/</span>
          {i.href ? (
            <Link href={i.href} className="inline-flex min-h-9 items-center underline decoration-2 underline-offset-4 decoration-transparent transition-colors duration-150 hover:decoration-ink">
              {i.label}
            </Link>
          ) : (
            <span className="font-medium text-ink">{i.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

const cardsWord = (n: number) => (n === 1 ? "1 карта" : `${n} ${n < 5 ? "карты" : "карт"}`);

/** Cells of each spread on a small grid: [col, row, turned]. Mirrors the reader layout. */
const GLYPH: Record<string, { cols: number; rows: number; cells: [number, number, boolean?][] }> = {
  "karta-dnya": { cols: 1, rows: 1, cells: [[0, 0]] },
  "da-ili-net": { cols: 1, rows: 1, cells: [[0, 0]] },
  "tri-karty": { cols: 3, rows: 1, cells: [[0, 0], [1, 0], [2, 0]] },
  "keltskiy-krest": { cols: 4, rows: 4, cells: [[1, 1], [1, 1, true], [1, 2], [0, 1], [1, 0], [2, 1], [3, 3], [3, 2], [3, 1], [3, 0]] },
  otnosheniya: { cols: 3, rows: 3, cells: [[0, 0], [2, 0], [1, 0], [1, 1], [0, 1], [2, 1], [1, 2]] },
};

function SpreadGlyph({ slug, fill, gap }: { slug: string; fill: string; gap: string }) {
  const g = GLYPH[slug] ?? GLYPH["tri-karty"];
  const cw = 22, ch = 36, s = 6;
  const w = g.cols * (cw + s) - s, h = g.rows * (ch + s) - s;
  return (
    <svg viewBox={`-2 -2 ${w + 4} ${h + 4}`} className="h-28 w-auto" aria-hidden>
      {g.cells.map(([c, r, turned], i) => {
        const x = c * (cw + s), y = r * (ch + s);
        return (
          <rect
            key={i}
            x={x}
            y={y}
            width={cw}
            height={ch}
            fill={fill}
            stroke={gap}
            strokeWidth={turned ? 3 : 0}
            transform={turned ? `rotate(90 ${x + cw / 2} ${y + ch / 2})` : undefined}
          />
        );
      })}
    </svg>
  );
}

const TILES = [
  { cls: "bg-lapis text-bg hover:bg-ink", fill: "#F3EBDB", gap: "#2342A6", sub: "text-bg/80" },
  { cls: "bg-ochre text-ink hover:bg-ink hover:text-bg", fill: "#17162B", gap: "#DFA325", sub: "text-ink" },
  { cls: "bg-candle text-on-accent hover:bg-ink", fill: "#F3EBDB", gap: "#C93A1C", sub: "text-on-accent/90" },
  { cls: "bg-ink text-bg hover:bg-lapis", fill: "#DFA325", gap: "#17162B", sub: "text-bg/80" },
  { cls: "bg-raised text-ink hover:bg-ink hover:text-bg", fill: "#C93A1C", gap: "#E8DCC5", sub: "" },
];

/** Poster mosaic: each spread is a flat colour block with its own layout drawn in cards. */
export function SpreadList() {
  const spreads = allSpreads();
  return (
    <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-5">
      {spreads.map((s, i) => {
        const t = TILES[i % TILES.length];
        return (
          <li key={s.slug} className="sm:max-lg:last:col-span-2">
            <Link
              href={spreadHref(s.slug)}
              className={`group flex h-full min-h-[240px] flex-col p-6 transition-colors duration-150 ${t.cls}`}
            >
              <SpreadGlyph slug={s.slug} fill={t.fill} gap={t.gap} />
              <span className="mt-auto flex items-center justify-between gap-3 pt-8">
                <span className="font-display text-[19px] leading-[1.2] font-medium">{s.name}</span>
                <ArrowRight className="size-5 shrink-0" strokeWidth={2} aria-hidden />
              </span>
              <span className="mt-2 text-[15px] leading-[1.45]">{s.short}</span>
              <span className="mt-3 text-[14px] font-medium">{cardsWord(s.positions.length)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export { CardGrid, type CardLite } from "./CardGrid";
