/** Shared deck types and links; safe for client components (no fs). Format: docs/DECKS.md. */
export type Family = "tarot" | "runes" | "oracle";
export type Palette = "lapis" | "cinnabar" | "ochre" | "ink";

export interface DeckCard {
  slug: string;
  name: string;
  group: string;
  number: number | string | null;
  symbol: string;
  keywords: string[];
  upright: string;
  reversed: string;
  advice: string;
  yes_no: string;
  love?: string;
  work?: string;
  /** Scan of the real card when one exists in public/decks/<deck>/ (or the RWS scans). */
  image?: string;
}

export interface DeckGroup {
  slug: string;
  name: string;
  note: string;
}

export interface Deck {
  slug: string;
  name: string;
  family: Family;
  short: string;
  description: string;
  history: string;
  author: string;
  year: string;
  reversals: boolean;
  palette: Palette;
  groups: DeckGroup[];
  cards: DeckCard[];
}

/** What a card face needs to know about its deck. */
export type DeckLook = Pick<Deck, "slug" | "family" | "palette">;

export const RWS = "raider-ueit";

export const FAMILY: Record<Family, { base: string; title: string; root: { href: string; label: string }; thing: [string, string, string] }> = {
  tarot: { base: "/taro/kolody", title: "Колоды Таро", root: { href: "/taro/", label: "Таро" }, thing: ["карта", "карты", "карт"] },
  runes: { base: "/runy", title: "Руны", root: { href: "/runy/", label: "Руны" }, thing: ["руна", "руны", "рун"] },
  oracle: { base: "/orakuly", title: "Карточные оракулы", root: { href: "/orakuly/", label: "Оракулы" }, thing: ["карта", "карты", "карт"] },
};

export function plural(n: number, [one, few, many]: [string, string, string]) {
  const m10 = n % 10, m100 = n % 100;
  const w = m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
  return `${n} ${w}`;
}

export const deckHref = (d: Pick<Deck, "slug" | "family">) => (d.slug === RWS ? "/taro/karty/" : `${FAMILY[d.family].base}/${d.slug}/`);
export const cardHref = (d: Pick<Deck, "slug" | "family">, card: string) =>
  d.slug === RWS ? `/taro/karty/${card}/` : `${FAMILY[d.family].base}/${d.slug}/${card}/`;
export const readHref = (d: Pick<Deck, "slug" | "family">, spread: string) =>
  d.slug === RWS ? (spread === "karta-dnya" ? "/taro/karta-dnya/" : `/taro/rasklady/${spread}/`) : `${FAMILY[d.family].base}/${d.slug}/gadat/${spread}/`;
