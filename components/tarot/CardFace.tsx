import Image from "next/image";

export type SuitKey = "kubki" | "mechi" | "zhezly" | "pentakli" | "major";

/** Flat colour block per suit: cups lapis, swords ink, wands cinnabar, pentacles ochre, major arcana paper. */
export const SUIT_STYLE: Record<SuitKey, { block: string; fg: string; hover: string; hex: string }> = {
  kubki: { block: "bg-lapis", fg: "text-bg", hover: "hover:bg-ink", hex: "var(--lapis)" },
  mechi: { block: "bg-ink", fg: "text-bg", hover: "hover:bg-lapis", hex: "var(--text)" },
  zhezly: { block: "bg-candle", fg: "text-on-accent", hover: "hover:bg-ink", hex: "var(--candle)" },
  pentakli: { block: "bg-ochre", fg: "text-ink", hover: "hover:bg-ink hover:text-bg", hex: "var(--ochre)" },
  major: { block: "bg-raised", fg: "text-ink", hover: "hover:bg-ink hover:text-bg", hex: "var(--raised)" },
};

export function suitOf(slug: string): SuitKey {
  for (const s of ["kubki", "mechi", "zhezly", "pentakli"] as const) if (slug.endsWith(`-${s}`)) return s;
  return "major";
}

/**
 * A real RWS scan framed flat: suit colour block, paper border, no shadow.
 * `arch` draws the scan in a tall arch (as the card of the day); `tone` overrides the block colour.
 */
export function CardFace({
  slug, name, reversed = false, className = "", priority = false, arch = false, tone,
}: { slug: string; name: string; reversed?: boolean; className?: string; priority?: boolean; arch?: boolean; tone?: string }) {
  const st = SUIT_STYLE[suitOf(slug)];
  const frame = arch ? "rounded-t-full px-[15%] pt-[15%]" : "p-[6px] sm:p-2";
  const outline = suitOf(slug) === "major" && !tone ? "border-2 border-ink" : "";
  return (
    <div className={`overflow-hidden ${frame} ${tone ? "" : st.block} ${outline} ${className}`} style={tone ? { background: tone } : undefined}>
      <Image
        src={`/tarot/${slug}.jpg`}
        alt={reversed ? `${name}, перевёрнутая` : name}
        width={346}
        height={600}
        priority={priority}
        className={`block h-auto w-full border-[5px] border-bg bg-raised ${arch ? "border-b-0" : ""} ${reversed ? "rotate-180" : ""}`}
      />
    </div>
  );
}

/** Face-down card: ink block, paper border, concentric flat shapes. Same box as CardFace. */
export function CardBack({ className = "" }: { className?: string }) {
  return (
    <div className={`bg-ink p-[6px] sm:p-2 ${className}`}>
      <svg viewBox="0 0 346 600" className="block h-auto w-full border-[5px] border-bg" role="img" aria-label="Рубашка карты">
        <rect width="346" height="600" fill="#2342A6" />
        <path d="M43 600V300a130 130 0 0 1 260 0V600Z" fill="#17162B" />
        <circle cx="173" cy="300" r="62" fill="#DFA325" />
        <circle cx="173" cy="300" r="26" fill="#C93A1C" />
        <rect x="43" y="548" width="260" height="8" fill="#F3EBDB" />
      </svg>
    </div>
  );
}
