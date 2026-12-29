import fs from "node:fs";
import path from "node:path";
import type { Lang } from "./i18n";
import { mdToHtml, mdToPlain } from "./markdown";

export interface Entry {
  slug: string;
  title: string;
  letter: string;
  date: string;
  image: string;
  text: string;
  related: string[];
}
export interface Translation {
  slug: string;
  title: string;
  text: string;
}

const DATA = path.join(process.cwd(), "data");
export const IMG_BASE = process.env.NEXT_PUBLIC_IMG_BASE ?? "https://erazahan.info";

function readJsonl<T>(file: string): T[] {
  const p = path.join(DATA, file);
  if (!fs.existsSync(p)) return [];
  return fs
    .readFileSync(p, "utf8")
    .split("\n")
    .filter(Boolean)
    .flatMap((l) => {
      try {
        return [JSON.parse(l) as T];
      } catch {
        return [];
      }
    });
}

interface Store {
  entries: Entry[];
  bySlug: Map<string, Entry>;
  ru: Map<string, Translation>;
  letters: { slug: string; label: string; slugs: string[] }[];
}

let store: Store | undefined;

function load(): Store {
  if (store) return store;
  const entries = readJsonl<Entry & { error?: string }>("entries.jsonl").filter(
    (e) => e.text && !e.error,
  );
  const bySlug = new Map(entries.map((e) => [e.slug, e]));
  const ru = new Map(
    readJsonl<Translation>("ru.jsonl")
      .filter((t) => t.title && t.text)
      .map((t) => [t.slug, t]),
  );
  const raw: Record<string, { label: string; slugs: string[] }> = fs.existsSync(
    path.join(DATA, "letters.json"),
  )
    ? JSON.parse(fs.readFileSync(path.join(DATA, "letters.json"), "utf8"))
    : {};
  const letters = Object.entries(raw)
    .map(([slug, v]) => {
      const slugs = v.slugs.filter((s) => bySlug.has(s));
      const counts = new Map<string, number>();
      for (const s of slugs) {
        const l = bySlug.get(s)!.letter;
        if (l) counts.set(l, (counts.get(l) ?? 0) + 1);
      }
      const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      return { slug, label: top ?? v.label, slugs };
    })
    .filter((l) => l.slugs.length);
  store = { entries, bySlug, ru, letters };
  return store;
}

export const allEntries = () => load().entries;
export const getEntry = (slug: string) => load().bySlug.get(slug);
export const getRu = (slug: string) => load().ru.get(slug);
export const hyLetters = () => load().letters;
export const hyLetter = (slug: string) => load().letters.find((l) => l.slug === slug);

export function titleOf(e: Entry, lang: Lang): string {
  return lang === "ru" ? (getRu(e.slug)?.title ?? e.title) : e.title;
}

export function hasRu(slug: string) {
  return load().ru.has(slug);
}

/** HTML ready for rendering: links to unknown entries become plain text, links get the language prefix. */
export function renderHtml(e: Entry, lang: Lang): string {
  const md = lang === "ru" ? (getRu(e.slug)?.text ?? e.text) : e.text;
  const { bySlug } = load();
  return mdToHtml(md, (slug) => (bySlug.has(slug) ? `${""}/${slug}/` : null));
}

export function entryPlain(e: Entry, lang: Lang): string {
  return mdToPlain(lang === "ru" ? (getRu(e.slug)?.text ?? e.text) : e.text);
}

/** Russian alphabet index built only from translated titles. */
export function ruLetters(): { letter: string; slugs: string[] }[] {
  const m = new Map<string, string[]>();
  for (const [slug, tr] of load().ru) {
    const l = tr.title.trim().charAt(0).toUpperCase().replace("Ё", "Е");
    if (!/[А-Я]/.test(l)) continue;
    (m.get(l) ?? m.set(l, []).get(l)!).push(slug);
  }
  return [...m.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], "ru"))
    .map(([letter, slugs]) => ({
      letter,
      slugs: slugs.sort((a, b) => getRu(a)!.title.localeCompare(getRu(b)!.title, "ru")),
    }));
}

export function latest(n: number, lang: Lang): Entry[] {
  const tr = load().entries.filter((e) => load().ru.has(e.slug));
  const list = lang === "ru" && tr.length ? tr : load().entries;
  return [...list].sort((a, b) => b.date.localeCompare(a.date)).slice(0, n);
}
