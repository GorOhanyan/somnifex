import fs from "node:fs";
import path from "node:path";

const DATA = path.join(process.cwd(), "data");

export interface Rubric {
  slug: string;
  title: string;
  description: string;
}
export interface Article {
  slug: string;
  rubric: string;
  title: string;
  date: string;
  sourceUrl: string;
  body: string;
}

let cache: { rubrics: Rubric[]; articles: Article[] } | null = null;

function parse(file: string, rubric: string): Article | null {
  const raw = fs.readFileSync(file, "utf8").replace(/\r/g, "");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return null;
  const meta: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i < 0) continue;
    meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"(.*)"$/, "$1");
  }
  if (!meta.title || !meta.slug) return null;
  return {
    slug: meta.slug,
    rubric: meta.rubric || rubric,
    title: meta.title,
    date: meta.date ?? "",
    sourceUrl: meta.source_url ?? "",
    body: m[2].trim(),
  };
}

function load() {
  if (cache) return cache;
  const dir = path.join(DATA, "journal");
  const rubrics: Rubric[] = JSON.parse(fs.readFileSync(path.join(dir, "rubrics.json"), "utf8"));
  const articles: Article[] = [];
  for (const r of rubrics) {
    const d = path.join(dir, r.slug);
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d)) {
      if (!f.endsWith(".md") || f.startsWith("._")) continue;
      const a = parse(path.join(d, f), r.slug);
      if (a) articles.push(a);
    }
  }
  articles.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.title.localeCompare(b.title, "ru")));
  cache = { rubrics, articles };
  return cache;
}

export const rubrics = () => load().rubrics;
export const rubric = (slug: string) => load().rubrics.find((r) => r.slug === slug);
export const articles = () => load().articles;
export const articlesIn = (r: string) => load().articles.filter((a) => a.rubric === r);
export const article = (r: string, slug: string) => load().articles.find((a) => a.rubric === r && a.slug === slug);

/** Slugs used in Markdown links: article slug, or a fixed site section. */
const SECTIONS: Record<string, string> = {
  sonnik: "/sonnik/",
  goroskop: "/goroskop/",
  taro: "/taro/",
  luna: "/luna/",
  "natalnaya-karta": "/natalnaya-karta/",
  "gadaniya-chisla": "/gadaniya/chisla/",
  "gadaniya-po-bukvam": "/gadaniya/po-bukvam/",
  "vazhnye-daty": "/vazhnye-daty/",
  imena: "/imena/",
};
export function linkFor(slug: string): string | null {
  if (SECTIONS[slug]) return SECTIONS[slug];
  const a = load().articles.find((x) => x.slug === slug);
  return a ? `/zhurnal/${a.rubric}/${a.slug}/` : null;
}

export const fmtDate = (d: string) => {
  const m = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  const mon = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  return `${Number(m[3])} ${mon[Number(m[2]) - 1]} ${m[1]}`;
};

export const articleWord = (n: number) => {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? "статья" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "статьи" : "статей";
};

/** Section data (data/sections/*) */
export function readSection(file: string): string {
  return fs.readFileSync(path.join(DATA, "sections", file), "utf8");
}

export interface FortuneData {
  intro: string;
  letters: { letter: string; text: string }[];
}
export const fortune = (): FortuneData => JSON.parse(readSection("fortune.json"));

/** Parse "### N" blocks of a numerology article into meanings keyed by number. */
export function numberMeanings(articleSlug: string): Record<number, string> {
  const a = article("numerologiya", articleSlug);
  const out: Record<number, string> = {};
  if (!a) return out;
  for (const m of a.body.matchAll(/### (\d)\n\n([^\n]+)/g)) out[Number(m[1])] = m[2].trim();
  return out;
}

export interface NameEntry { slug: string; name: string; hy: string; letter: string; gender: "m" | "f"; meaning: string }
let namesCache: NameEntry[] | null = null;
export function names(): NameEntry[] {
  if (namesCache) return namesCache;
  const p = path.join(DATA, "sections", "names.json");
  namesCache = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : [];
  return namesCache!;
}
