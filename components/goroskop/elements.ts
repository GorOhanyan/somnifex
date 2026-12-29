import type { SignSlug } from "./data";

export type El = "fire" | "earth" | "air" | "water";

export const EL_OF: Record<SignSlug, El> = {
  oven: "fire", lev: "fire", strelec: "fire",
  telec: "earth", deva: "earth", kozerog: "earth",
  bliznecy: "air", vesy: "air", vodolei: "air",
  rak: "water", skorpion: "water", ryby: "water",
};

export const EL_NAME: Record<El, string> = { fire: "Огонь", earth: "Земля", air: "Воздух", water: "Вода" };

/** Flat tile colours: background class + readable foreground class. */
export const EL_BG: Record<El, string> = {
  fire: "bg-candle text-on-accent",
  earth: "bg-ochre text-ink",
  air: "bg-ink text-bg",
  water: "bg-lapis text-bg",
};

/** Raw CSS colour of an element (for SVG fills) and its ink on top. */
export const EL_FILL: Record<El, string> = { fire: "var(--candle)", earth: "var(--ochre)", air: "var(--text)", water: "var(--lapis)" };
export const EL_ON: Record<El, string> = { fire: "var(--on-accent)", earth: "var(--text)", air: "var(--bg)", water: "var(--bg)" };
