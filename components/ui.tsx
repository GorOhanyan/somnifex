// Shared primitives of the «Миниатюра» theme. See docs/DESIGN.md.
import Link from "next/link";

type C = { children: React.ReactNode; className?: string };

export const ELEMENT_COLOR = { fire: "var(--candle)", earth: "var(--ochre)", air: "var(--text)", water: "var(--lapis)" } as const;
export const SIGN_ELEMENT: Record<string, keyof typeof ELEMENT_COLOR> = {
  oven: "fire", lev: "fire", strelec: "fire",
  telec: "earth", deva: "earth", kozerog: "earth",
  bliznecy: "air", vesy: "air", vodolei: "air", vodoley: "air",
  rak: "water", skorpion: "water", ryby: "water",
};

const btnBase =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-[16px] font-semibold transition-colors duration-150 disabled:opacity-40";
export const btnPrimary = `${btnBase} bg-candle text-on-accent hover:bg-candle-deep`;
export const btnSecondary = `${btnBase} border-2 border-ink text-ink hover:bg-ink hover:text-bg`;
export const chip =
  "inline-flex min-h-9 items-center rounded-full border-2 border-ink px-4 text-[15px] font-medium text-ink transition-colors duration-150 hover:bg-ink hover:text-bg";
export const chipOn = "inline-flex min-h-9 items-center rounded-full border-2 border-ink bg-ink px-4 text-[15px] font-medium text-bg";
export const input =
  "h-13 w-full rounded-2xl border-2 border-ink bg-card px-4 text-[16px] text-ink placeholder:text-ink-3 outline-none focus:shadow-[0_0_0_4px_var(--ochre)]";
export const card = "rounded-3xl border-2 border-ink bg-card";
export const link = "font-medium text-candle underline decoration-2 underline-offset-4 hover:decoration-[3px]";

export function ButtonLink({ href, children, variant = "primary", className = "" }: C & { href: string; variant?: "primary" | "secondary" }) {
  return (
    <Link href={href} className={`${variant === "primary" ? btnPrimary : btnSecondary} ${className}`}>
      {children}
    </Link>
  );
}

/** Page hero: big display title + lead + optional visual on the right. */
export function PageHero({ title, lead, kicker, children, visual }: { title: React.ReactNode; lead?: React.ReactNode; kicker?: React.ReactNode; children?: React.ReactNode; visual?: React.ReactNode }) {
  return (
    <section className="mx-auto grid max-w-[1320px] items-center gap-10 px-4 pt-8 pb-14 sm:px-6 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:pt-12 md:pb-20">
      <div className="rise">
        {kicker && <div className="mb-5 text-[15px] font-medium text-ink-2">{kicker}</div>}
        <h1 className="font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium text-ink">{title}</h1>
        {lead && <p className="mt-5 max-w-[46ch] text-[18px] leading-[1.5] text-ink-2">{lead}</p>}
        {children && <div className="mt-8">{children}</div>}
      </div>
      {visual && <div className="fade">{visual}</div>}
    </section>
  );
}

export function Section({ title, lead, aside, children, className = "", band }: C & { title?: React.ReactNode; lead?: React.ReactNode; aside?: React.ReactNode; band?: "lapis" | "paper2" | "ink" }) {
  const bandCls = band === "lapis" ? "bg-lapis text-bg" : band === "paper2" ? "bg-raised" : band === "ink" ? "bg-ink text-bg" : "";
  return (
    <section className={`${bandCls} ${className}`}>
      <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 md:py-20">
        {(title || aside) && (
          <div className="mb-8 flex flex-wrap items-end justify-between gap-6 md:mb-10">
            <div>
              {title && <h2 className="font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">{title}</h2>}
              {lead && <p className={`mt-3 max-w-[56ch] text-[16px] leading-[1.5] ${band ? "opacity-80" : "text-ink-2"}`}>{lead}</p>}
            </div>
            {aside}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}

/** Arch frame (top fully rounded) — used for cards of the day, featured images. */
export function Arch({ children, color = "var(--lapis)", className = "" }: C & { color?: string }) {
  return (
    <div className={`overflow-hidden rounded-t-full px-[16%] pt-[16%] ${className}`} style={{ background: color }}>
      {children}
    </div>
  );
}

/** Flat moon-phase disc: fraction lit 0..1, waxing true/false. Ink shadow on paper. */
export function PhaseDisc({ lit, waxing, size = 28, light = "var(--ochre)", dark = "var(--text)" }: { lit: number; waxing: boolean; size?: number; light?: string; dark?: string }) {
  const r = 50;
  const k = 1 - 2 * lit; // terminator x-scale
  const rx = Math.abs(k) * r;
  const sweepOuter = waxing ? 1 : 0;
  const d = `M50 0 A${r} ${r} 0 0 ${sweepOuter} 50 100 A${rx} ${r} 0 0 ${k > 0 ? sweepOuter : 1 - sweepOuter} 50 0Z`;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden className="flex-none">
      <circle cx="50" cy="50" r="50" fill={dark} />
      <path d={d} fill={light} />
    </svg>
  );
}
