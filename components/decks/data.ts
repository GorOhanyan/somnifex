import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { allCards, allSpreads, type Spread } from "@/components/tarot/data";
import { RWS, type Deck, type DeckCard, type Family } from "./types";

/** Menu order (as the owner listed them); decks not named here follow by name. */
const ORDER = [
  RWS, "manara", "78-dverei", "angelov", "bezumnoi-luny", "chernyi-grimuar", "cvetov", "gnomov", "klassicheskoe",
  "koleso-goda", "marselskoe", "chekkoli", "osho-dzen", "russkoe", "slavyanskih-legend", "svetlogo-providca", "tenei",
  "tota", "vedm", "visconti-sforca", "papyusa", "romanticheskoe",
  "skandinavskie-runy", "slavyanskie-runy", "vikkanskie-runy", "tyurkskie-runy", "gotskie-runy", "rezy-roda",
  "lenorman", "igralnye-karty", "cyganskie-karty", "dorin-verche", "leticiya", "simbolon", "svedenborg", "bellini",
  "ekateriny", "zhozefiny",
];

const DIR = path.join(process.cwd(), "data", "decks");
const PUB = path.join(process.cwd(), "public", "decks");
/** Scans uploaded in the admin panel (shared with the API, which serves them). */
const UPLOADS = path.join(process.env.UPLOADS_DIR ?? path.join(process.cwd(), "uploads"), "decks");

function rws(): Deck {
  const groupOf = (c: ReturnType<typeof allCards>[number]) => (c.arcana === "major" ? "major" : c.suit ?? "major");
  return {
    slug: RWS,
    name: "Таро Райдера — Уэйта",
    family: "tarot",
    short: "Классическая колода 1909 года, основа современного таро",
    description: "",
    history: "",
    author: "Артур Эдвард Уэйт, Памела Колман Смит",
    year: "1909",
    reversals: true,
    palette: "lapis",
    groups: [],
    cards: allCards().map(
      (c): DeckCard => ({
        slug: c.slug, name: c.name, group: groupOf(c), number: c.number, symbol: "", keywords: c.keywords,
        upright: c.upright, reversed: c.reversed, advice: c.advice, yes_no: c.yes_no, love: c.love, work: c.work,
        image: `/tarot/${c.slug}.jpg`,
      }),
    ),
  };
}

/** A scan put into public/decks/<deck>/<card>.(webp|jpg|png) replaces the drawn face. */
function withImages(d: Deck): Deck {
  const dir = path.join(PUB, d.slug);
  if (!existsSync(dir)) return d;
  return {
    ...d,
    cards: d.cards.map((c) => {
      const ext = ["webp", "jpg", "png"].find((e) => existsSync(path.join(dir, `${c.slug}.${e}`)));
      return ext ? { ...c, image: `/decks/${d.slug}/${c.slug}.${ext}` } : c;
    }),
  };
}

function normalize(raw: Partial<Deck>, slug: string): Deck | null {
  if (!raw || !Array.isArray(raw.cards) || raw.cards.length === 0) return null;
  const family: Family = raw.family === "runes" || raw.family === "oracle" ? raw.family : "tarot";
  return {
    slug,
    name: raw.name || slug,
    family,
    short: raw.short ?? "",
    description: raw.description ?? "",
    history: raw.history ?? "",
    author: raw.author ?? "",
    year: String(raw.year ?? ""),
    reversals: !!raw.reversals,
    palette: raw.palette && ["lapis", "cinnabar", "ochre", "ink"].includes(raw.palette) ? raw.palette : "lapis",
    groups: Array.isArray(raw.groups) ? raw.groups : [],
    cards: raw.cards
      .filter((c) => c && c.slug && c.name)
      .map((c) => ({
        slug: String(c.slug), name: String(c.name), group: c.group ?? "", number: c.number ?? null, symbol: c.symbol ?? "",
        keywords: Array.isArray(c.keywords) ? c.keywords : [], upright: c.upright ?? "", reversed: c.reversed ?? "",
        advice: c.advice ?? "", yes_no: c.yes_no ?? "",
      })),
  };
}

let cache: Deck[] | null = null;
export function allDecks(): Deck[] {
  if (cache) return cache;
  const files = existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith(".json") && !f.startsWith("_") && !f.startsWith(".")) : [];
  const decks: Deck[] = [rws()];
  for (const f of files) {
    const slug = f.replace(/\.json$/, "");
    try {
      const d = normalize(JSON.parse(readFileSync(path.join(DIR, f), "utf8")), slug);
      if (d) decks.push(withImages(d));
    } catch {
      // a half-written file is skipped until it parses
    }
  }
  const rank = (s: string) => (ORDER.includes(s) ? ORDER.indexOf(s) : ORDER.length);
  decks.sort((a, b) => rank(a.slug) - rank(b.slug) || a.name.localeCompare(b.name, "ru"));
  cache = process.env.NODE_ENV === "production" ? decks : null;
  return decks;
}

/** Uploaded scans win over the built-in ones; read on every render so a new upload shows without a rebuild. */
function withUploads(d: Deck): Deck {
  const dir = path.join(UPLOADS, d.slug);
  let files: string[];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith(".jpg") && !f.startsWith("."));
  } catch {
    return d;
  }
  if (!files.length) return d;
  const has = new Map(files.map((f) => [f.slice(0, -4), f]));
  return {
    ...d,
    cards: d.cards.map((c) => {
      const f = has.get(c.slug);
      if (!f) return c;
      const v = Math.round(statSync(path.join(dir, f)).mtimeMs).toString(36);
      return { ...c, image: `/api/deck-images/${d.slug}/${c.slug}.jpg?v=${v}` };
    }),
  };
}

export const decksOf = (f: Family) => allDecks().filter((d) => d.family === f).map(withUploads);
export const getDeck = (slug: string, f?: Family) => {
  const d = allDecks().find((x) => x.slug === slug && (!f || x.family === f));
  return d && withUploads(d);
};

export function familySpreads(f: Family): Spread[] {
  if (f === "tarot") return allSpreads();
  try {
    return JSON.parse(readFileSync(path.join(DIR, f === "runes" ? "_spreads-runes.json" : "_spreads-oracle.json"), "utf8"));
  } catch {
    return [];
  }
}

/** Groups to show: declared ones that have cards, then any group used by cards but not declared. */
export function groupsOf(d: Deck) {
  const used = new Set(d.cards.map((c) => c.group));
  const declared = d.groups.filter((g) => used.has(g.slug));
  const extra = [...used].filter((g) => !declared.some((x) => x.slug === g)).map((g) => ({ slug: g, name: g ? g : "Карты", note: "" }));
  return [...declared, ...extra];
}
