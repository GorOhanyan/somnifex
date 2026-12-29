import type { DeckCard, DeckLook, Palette } from "./types";

/** Deck colour: outer block, ink on it, and the second colour of the emblem. */
const PAL: Record<Palette, { block: string; hex: string; on: string; second: string }> = {
  lapis: { block: "bg-lapis", hex: "#2342A6", on: "#F3EBDB", second: "#DFA325" },
  cinnabar: { block: "bg-candle", hex: "#C93A1C", on: "#F3EBDB", second: "#17162B" },
  ochre: { block: "bg-ochre", hex: "#DFA325", on: "#17162B", second: "#C93A1C" },
  ink: { block: "bg-ink", hex: "#17162B", on: "#F3EBDB", second: "#C93A1C" },
};

const ROMAN = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI", "XXII"];

function hash(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** Suit emblems in a 100×100 box, flat shapes only. */
const SUIT: Record<string, (c: string, d: string) => React.ReactNode> = {
  zhezly: (c, d) => (
    <>
      <rect x="45" y="10" width="10" height="80" fill={c} />
      <circle cx="50" cy="14" r="9" fill={d} />
      <path d="M55 36l16-8v10l-16 8zM45 56l-16-8v10l16 8z" fill={c} />
    </>
  ),
  kubki: (c, d) => (
    <>
      <path d="M22 18h56a28 28 0 0 1-56 0z" fill={c} />
      <rect x="46" y="46" width="8" height="28" fill={c} />
      <rect x="30" y="74" width="40" height="10" fill={c} />
      <circle cx="50" cy="22" r="7" fill={d} />
    </>
  ),
  mechi: (c, d) => (
    <>
      <path d="M50 6l7 14v52h-14V20z" fill={c} />
      <rect x="28" y="70" width="44" height="8" fill={c} />
      <rect x="46" y="78" width="8" height="12" fill={c} />
      <circle cx="50" cy="93" r="5" fill={d} />
    </>
  ),
  pentakli: (c, d) => (
    <>
      <circle cx="50" cy="50" r="38" fill={c} />
      <path d="M50 22l8 24h25l-20 15 8 24-21-15-21 15 8-24-20-15h25z" fill={d} />
    </>
  ),
};
const SUIT_ALIASES: Record<string, string> = {
  dinarii: "pentakli", denarii: "pentakli", monety: "pentakli", diski: "pentakli", raduga: "pentakli", radugi: "pentakli",
  chashi: "kubki", voda: "kubki", posohi: "zhezly", ogon: "zhezly", oblaka: "mechi",
};

/** Emblem for a card without a scan: suit sign, rune, or an arch-and-disc motif varied per card. */
function Emblem({ look, card, c, d }: { look: DeckLook; card: Pick<DeckCard, "slug" | "group" | "symbol">; c: string; d: string }) {
  if (look.family === "runes") {
    return card.symbol ? (
      <svg viewBox="0 0 60 100" className="h-[66%] w-auto" aria-hidden>
        <path d={card.symbol} fill="none" stroke={c} strokeWidth="7" strokeLinecap="square" strokeLinejoin="miter" />
      </svg>
    ) : (
      <svg viewBox="0 0 60 100" className="h-[66%] w-auto" aria-hidden>
        <rect x="10" y="10" width="40" height="80" fill="none" stroke={c} strokeWidth="5" strokeDasharray="8 8" />
      </svg>
    );
  }
  const suit = SUIT[card.group] ?? SUIT[SUIT_ALIASES[card.group] ?? ""];
  if (suit) {
    return (
      <svg viewBox="0 0 100 100" className="w-[78%]" aria-hidden>
        {suit(c, d)}
      </svg>
    );
  }
  const h = hash(card.slug);
  const cy = 34 + (h % 4) * 8;
  const r = 12 + ((h >> 3) % 3) * 5;
  const motif = (h >> 6) % 3;
  return (
    <svg viewBox="0 0 100 100" className="w-[88%]" aria-hidden>
      <path d="M14 100V48a36 36 0 0 1 72 0v52z" fill={c} />
      {motif === 0 && <circle cx="50" cy={cy} r={r} fill={d} />}
      {motif === 1 && <path d={`M${50 - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r * 0.8} ${r} 0 1 1 -${2 * r} 0z`} fill={d} />}
      {motif === 2 && <path d={`M50 ${cy - r}l${r * 0.3} ${r * 0.7} ${r * 0.7} ${r * 0.3} -${r * 0.7} ${r * 0.3} -${r * 0.3} ${r * 0.7} -${r * 0.3} -${r * 0.7} -${r * 0.7} -${r * 0.3} ${r * 0.7} -${r * 0.3}z`} fill={d} />}
      <rect x="14" y="92" width="72" height="4" fill={d} />
    </svg>
  );
}

/**
 * Face of any deck's card. A real scan when the deck has one, otherwise a flat card drawn
 * in the deck colour: number on top, emblem, name below. Sizes follow the card width.
 */
export default function DeckFace({
  look, card, reversed = false, className = "", priority = false,
}: {
  look: DeckLook;
  card: Pick<DeckCard, "slug" | "name" | "group" | "number" | "symbol" | "image">;
  reversed?: boolean;
  className?: string;
  priority?: boolean;
}) {
  const p = PAL[look.palette];
  const alt = reversed ? `${card.name}, перевёрнутая` : card.name;
  if (card.image) {
    return (
      <div className={`${p.block} p-[6px] sm:p-2 ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={card.image} alt={alt} loading={priority ? "eager" : "lazy"} className={`block aspect-[346/600] h-auto w-full border-[5px] border-bg bg-raised object-contain ${reversed ? "rotate-180" : ""}`} />
      </div>
    );
  }
  const num =
    card.number === null || card.number === "" ? "" : look.family === "tarot" && card.group === "major" && typeof card.number === "number" ? ROMAN[card.number] ?? String(card.number) : String(card.number);
  const runes = look.family === "runes";
  return (
    <div className={`${p.block} p-[6px] sm:p-2 ${className}`} role="img" aria-label={alt}>
      <div className={`@container relative aspect-[346/600] w-full border-[5px] border-bg ${runes ? "bg-raised" : "bg-bg"} ${reversed ? "rotate-180" : ""}`}>
        <div className="absolute inset-[4%] flex flex-col items-center justify-between border border-ink/25 px-[5%] py-[7%] text-center">
          <span className="font-display text-[11cqw] leading-none font-medium" style={{ color: p.hex === "#DFA325" ? "#17162B" : p.hex }}>
            {num || " "}
          </span>
          <Emblem look={look} card={card} c={runes ? "#17162B" : p.hex} d={p.second} />
          <span className="line-clamp-3 font-display text-[8.5cqw] leading-[1.15] font-medium text-ink [overflow-wrap:anywhere]">
            {card.name}
          </span>
        </div>
      </div>
    </div>
  );
}

/** Face-down card in the deck colour. Same box as DeckFace. */
export function DeckBack({ look, className = "" }: { look: DeckLook; className?: string }) {
  const p = PAL[look.palette];
  return (
    <div className={`bg-ink p-[6px] sm:p-2 ${className}`}>
      <svg viewBox="0 0 346 600" className="block h-auto w-full border-[5px] border-bg" role="img" aria-label="Рубашка">
        <rect width="346" height="600" fill={p.hex} />
        <path d="M43 600V300a130 130 0 0 1 260 0V600Z" fill={look.palette === "ink" ? "#2342A6" : "#17162B"} />
        <circle cx="173" cy="300" r="62" fill={p.second === "#17162B" ? "#DFA325" : p.second} />
        <circle cx="173" cy="300" r="26" fill={p.on} />
        <rect x="43" y="548" width="260" height="8" fill="#F3EBDB" />
      </svg>
    </div>
  );
}

export { PAL as DECK_PALETTE };
