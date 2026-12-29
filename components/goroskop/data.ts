import fs from "node:fs";
import path from "node:path";

export const SLUGS = ["oven", "telec", "bliznecy", "rak", "lev", "deva", "vesy", "skorpion", "strelec", "kozerog", "vodolei", "ryby"] as const;
export type SignSlug = (typeof SLUGS)[number];

export type SignData = {
  slug: SignSlug;
  name: string;
  dates: string;
  element: string;
  modality: string;
  ruler: string;
  glyph: string;
  summary: string;
  sections: { character: string; love: string; work: string; health: string; strengths: string; man: string; woman: string; stones: string };
};

export type Compat = { score_love: number; score_friendship: number; score_marriage: number; text: string };

const dir = path.join(process.cwd(), "data", "zodiac");
let cache: SignData[] | null = null;

export function allSigns(): SignData[] {
  if (!cache) cache = JSON.parse(fs.readFileSync(path.join(dir, "signs.json"), "utf8"));
  return cache!;
}

export function getSign(slug: string): SignData | undefined {
  return allSigns().find((s) => s.slug === slug);
}

/** All 78 unordered pairs, in zodiac order: "oven-telec", "oven-oven", ... */
export function allPairs(): string[] {
  const out: string[] = [];
  for (let i = 0; i < 12; i++) for (let j = i; j < 12; j++) out.push(`${SLUGS[i]}-${SLUGS[j]}`);
  return out;
}

export function parsePair(pair: string): [SignData, SignData] | null {
  const m = pair.match(/^([a-z]+)-([a-z]+)$/);
  if (!m) return null;
  const [a, b] = [getSign(m[1]), getSign(m[2])];
  if (!a || !b || SLUGS.indexOf(a.slug) > SLUGS.indexOf(b.slug)) return null;
  return [a, b];
}

export function getCompat(a: string, b: string): Compat | null {
  try {
    const all = JSON.parse(fs.readFileSync(path.join(dir, "compat.json"), "utf8"));
    return all[`${a}:${b}`] ?? null;
  } catch {
    return null;
  }
}

export const signLink = (slug: string) => ((SLUGS as readonly string[]).includes(slug) ? `/goroskop/${slug}/` : null);
