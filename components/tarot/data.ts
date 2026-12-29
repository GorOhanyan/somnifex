import { readFileSync } from "node:fs";
import path from "node:path";

export type Suit = "zhezly" | "kubki" | "mechi" | "pentakli";
export interface Card {
  slug: string;
  name: string;
  arcana: "major" | "minor";
  suit: Suit | null;
  number: number | string | null;
  keywords: string[];
  upright: string;
  reversed: string;
  love: string;
  work: string;
  advice: string;
  yes_no: string;
  image: string;
}
export interface Position {
  name: string;
  meaning: string;
}
export interface Spread {
  slug: string;
  name: string;
  short: string;
  description: string;
  positions: Position[];
}

export const MAJORS: [string, string][] = [
  ["shut", "Шут"], ["mag", "Маг"], ["verkhovnaya-zhrica", "Верховная Жрица"], ["imperatrica", "Императрица"],
  ["imperator", "Император"], ["ierofant", "Иерофант"], ["vlyublennye", "Влюблённые"], ["kolesnica", "Колесница"],
  ["sila", "Сила"], ["otshelnik", "Отшельник"], ["koleso-fortuny", "Колесо Фортуны"], ["spravedlivost", "Справедливость"],
  ["poveshennyi", "Повешенный"], ["smert", "Смерть"], ["umerennost", "Умеренность"], ["dyavol", "Дьявол"],
  ["bashnya", "Башня"], ["zvezda", "Звезда"], ["luna", "Луна"], ["solnce", "Солнце"], ["sud", "Суд"], ["mir", "Мир"],
];
export const RANKS: [string, string][] = [
  ["tuz", "Туз"], ["dvoika", "Двойка"], ["troika", "Тройка"], ["chetverka", "Четвёрка"], ["pyaterka", "Пятёрка"],
  ["shesterka", "Шестёрка"], ["semerka", "Семёрка"], ["vosmerka", "Восьмёрка"], ["devyatka", "Девятка"],
  ["desyatka", "Десятка"], ["pazh", "Паж"], ["rycar", "Рыцарь"], ["koroleva", "Королева"], ["korol", "Король"],
];
export const SUITS: { slug: Suit; name: string; genitive: string; note: string }[] = [
  { slug: "zhezly", name: "Жезлы", genitive: "Жезлов", note: "Огонь: энергия, воля, дело" },
  { slug: "kubki", name: "Кубки", genitive: "Кубков", note: "Вода: чувства, отношения, интуиция" },
  { slug: "mechi", name: "Мечи", genitive: "Мечей", note: "Воздух: мысли, решения, конфликты" },
  { slug: "pentakli", name: "Пентакли", genitive: "Пентаклей", note: "Земля: деньги, труд, быт" },
];

const stub = (slug: string, name: string, arcana: "major" | "minor", suit: Suit | null, number: number): Card => ({
  slug, name, arcana, suit, number, keywords: [], upright: "", reversed: "", love: "", work: "", advice: "", yes_no: "", image: `/tarot/${slug}.jpg`,
});

/** Canonical 78 cards in deck order. */
const CANON: Card[] = [
  ...MAJORS.map(([s, n], i) => stub(s, n, "major", null, i)),
  ...SUITS.flatMap((su) => RANKS.map(([r, n], i) => stub(`${r}-${su.slug}`, `${n} ${su.genitive}`, "minor", su.slug, i + 1))),
];

function read(file: string): Partial<Card>[] {
  try {
    const raw = readFileSync(path.join(process.cwd(), "data", "tarot", file), "utf8");
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

let cache: Card[] | null = null;
/** 78 cards: text from data/tarot/*.json where it exists, canonical name and image otherwise. */
export function allCards(): Card[] {
  if (cache) return cache;
  const bySlug = new Map<string, Partial<Card>>();
  for (const c of [...read("major.json"), ...read("minor.json")]) if (c.slug) bySlug.set(c.slug, c);
  cache = CANON.map((c) => {
    const d = bySlug.get(c.slug);
    return d ? { ...c, ...d, keywords: d.keywords ?? [], image: d.image || c.image } : c;
  });
  return cache;
}

export const getCard = (slug: string) => allCards().find((c) => c.slug === slug);
export const hasText = (c: Card) => c.upright.trim().length > 0;

export function allSpreads(): Spread[] {
  try {
    return JSON.parse(readFileSync(path.join(process.cwd(), "data", "tarot", "spreads.json"), "utf8"));
  } catch {
    return [];
  }
}
export const getSpread = (slug: string) => allSpreads().find((s) => s.slug === slug);

export const spreadHref = (slug: string) => (slug === "karta-dnya" ? "/taro/karta-dnya/" : `/taro/rasklady/${slug}/`);
export const suitName = (s: Suit | null) => SUITS.find((x) => x.slug === s)?.name ?? "";
