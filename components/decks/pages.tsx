import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Shell from "@/components/Shell";
import { ButtonLink, PageHero, Section } from "@/components/ui";
import { mdToHtml, mdToPlain } from "@/lib/markdown";
import DeckFace, { DECK_PALETTE } from "./DeckFace";
import DeckReader from "./DeckReader";
import { decksOf, familySpreads, getDeck, groupsOf } from "./data";
import { cardHref, deckHref, FAMILY, plural, readHref, RWS, type Deck, type Family } from "./types";

const link = () => null;

function Crumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Навигация" className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-2 px-4 pt-6 text-[15px] text-ink-2 sm:px-6">
      {items.map((i, n) => (
        <span key={i.label + n} className="flex items-center gap-2">
          {n > 0 && <span aria-hidden>/</span>}
          {i.href ? (
            <Link href={i.href} className="inline-flex min-h-9 items-center underline decoration-transparent decoration-2 underline-offset-4 transition-colors duration-150 hover:decoration-ink">
              {i.label}
            </Link>
          ) : (
            <span className="font-medium text-ink">{i.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

const rootCrumbs = (f: Family) => (f === "tarot" ? [FAMILY.tarot.root, { href: "/taro/kolody/", label: "Колоды" }] : [FAMILY[f].root]);

/** Three cards fanned as the cover of a deck tile. */
function Fan({ deck }: { deck: Deck }) {
  let h = 0;
  for (const ch of deck.slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const majors = deck.cards.filter((c) => c.group === "major");
  const pool = majors.length >= 3 ? majors : deck.cards;
  const n = pool.length;
  const idx: number[] = [];
  for (let k = 0; idx.length < Math.min(3, n) && k < 30; k++) {
    const i = (h >>> (k % 20)) % n;
    if (!idx.includes(i) && (deck.family !== "runes" || pool[i].symbol)) idx.push(i);
  }
  for (let i = 0; idx.length < Math.min(3, n); i++) if (!idx.includes(i)) idx.push(i);
  const pick = idx.map((i) => pool[i]);
  return (
    <div className="flex items-end justify-center gap-1.5 px-2">
      {pick.map((c, i) => (
        <DeckFace key={c.slug} look={deck} card={c} className={`w-[30%] ${i === 1 ? "-mb-0" : "mb-3"}`} />
      ))}
    </div>
  );
}

function DeckTiles({ decks }: { decks: Deck[] }) {
  return (
    <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
      {decks.map((d) => (
        <li key={d.slug}>
          <Link href={deckHref(d)} className="group flex h-full flex-col bg-raised p-5 pt-6 transition-colors duration-150 hover:bg-ink hover:text-bg">
            <Fan deck={d} />
            <span className="mt-6 flex items-center justify-between gap-3">
              <span className="font-display text-[20px] leading-[1.2] font-medium">{d.name}</span>
              <ArrowRight className="size-5 shrink-0" strokeWidth={2} aria-hidden />
            </span>
            {d.short && <span className="mt-2 text-[15px] leading-[1.45] opacity-80">{d.short}</span>}
            <span className="mt-3 text-[14px] font-medium opacity-70">
              {plural(d.cards.length, FAMILY[d.family].thing)}
              {d.author ? ` · ${d.author}` : ""}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const INTRO: Record<Family, { title: string; lead: string; meta: string }> = {
  tarot: {
    title: "Колоды Таро",
    lead: "Гадайте на любой колоде: классический Райдер — Уэйт, Марсельское таро, Тот, Манара, Ошо Дзен и другие. У каждой колоды свои образы и толкования, а расклады общие.",
    meta: "Колоды Таро онлайн: Райдер — Уэйт, Тот, Марсельское, Манара, Ошо Дзен и другие. Значения карт и бесплатные расклады с толкованием.",
  },
  runes: {
    title: "Руны",
    lead: "Скандинавский футарк, славянские, тюркские, готские и викканские руны. Значение каждого знака, руна дня и расклады с толкованием.",
    meta: "Гадание на рунах онлайн: скандинавские, славянские, тюркские, готские, викканские руны. Значения рун и бесплатные расклады.",
  },
  oracle: {
    title: "Карточные оракулы",
    lead: "Ленорман, игральные и цыганские карты, Симболон и другие оракулы. Карта дня, «да или нет» и расклады с толкованием.",
    meta: "Гадание на картах онлайн: Ленорман, игральные карты, цыганские карты, Симболон и другие оракулы. Значения карт и расклады.",
  },
};

export const familyMeta = (f: Family): Metadata => ({ title: INTRO[f].title, description: INTRO[f].meta });

export function FamilyIndex({ family }: { family: Family }) {
  const decks = decksOf(family);
  const cover = decks.find((d) => d.slug !== RWS) ?? decks[0];
  const others = (Object.keys(FAMILY) as Family[]).filter((f) => f !== family);
  return (
    <Shell lang="ru">
      <PageHero
        title={INTRO[family].title}
        lead={INTRO[family].lead}
        visual={cover ? <div className="mx-auto max-w-[460px]"><Fan deck={cover} /></div> : undefined}
      >
        <p className="text-[15px] font-medium text-ink-2">{plural(decks.length, family === "runes" ? ["система", "системы", "систем"] : ["колода", "колоды", "колод"])}</p>
      </PageHero>
      <Section className="!pt-0">
        <DeckTiles decks={decks} />
      </Section>
      <Section band="paper2" title="Другие системы гадания">
        <ul className="flex flex-wrap gap-2">
          {others.map((f) => (
            <li key={f}>
              <ButtonLink href={f === "tarot" ? "/taro/kolody/" : `${FAMILY[f].base}/`} variant="secondary">
                {FAMILY[f].title}
              </ButtonLink>
            </li>
          ))}
        </ul>
      </Section>
    </Shell>
  );
}

/* ---------- deck ---------- */

export function deckParams(family: Family) {
  return decksOf(family).filter((d) => d.slug !== RWS).map((d) => ({ deck: d.slug }));
}

export function deckMeta(family: Family, slug: string): Metadata {
  const d = getDeck(slug, family);
  if (!d) return {};
  const what = family === "runes" ? "значения рун и расклады онлайн" : "значения карт и расклады онлайн";
  return { title: `${d.name}: ${what}`, description: d.short || mdToPlain(d.description).slice(0, 170) };
}

export function DeckPage({ family, slug }: { family: Family; slug: string }) {
  const d = getDeck(slug, family);
  if (!d || d.slug === RWS) notFound();
  const spreads = familySpreads(family);
  const groups = groupsOf(d);
  const p = DECK_PALETTE[d.palette];
  return (
    <Shell lang="ru">
      <Crumbs items={[...rootCrumbs(family), { label: d.name }]} />
      <PageHero
        title={d.name}
        lead={d.short}
        kicker={[d.author, d.year, plural(d.cards.length, FAMILY[family].thing)].filter(Boolean).join(" · ")}
        visual={<div className="mx-auto max-w-[460px]"><Fan deck={d} /></div>}
      >
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={readHref(d, spreads.find((s) => s.slug === "tri-karty")?.slug ?? spreads[0]?.slug ?? "")}>
            Гадать
            <ArrowRight className="size-[18px]" strokeWidth={2} />
          </ButtonLink>
          <ButtonLink href="#karty" variant="secondary">
            {family === "runes" ? "Все руны" : "Все карты"}
          </ButtonLink>
        </div>
      </PageHero>

      <section style={{ background: p.hex, color: p.on }}>
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 md:py-20">
          <h2 className="font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">Расклады</h2>
          <ul className="mt-8 grid gap-1 sm:grid-cols-2 lg:grid-cols-4">
            {spreads.map((s) => (
              <li key={s.slug}>
                <Link href={readHref(d, s.slug)} className="flex h-full min-h-[150px] flex-col bg-bg p-5 text-ink transition-colors duration-150 hover:bg-ink hover:text-bg">
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-display text-[19px] leading-[1.2] font-medium">{s.name}</span>
                    <ArrowRight className="size-5 shrink-0" strokeWidth={2} aria-hidden />
                  </span>
                  <span className="mt-2 text-[15px] leading-[1.45] opacity-80">{s.short}</span>
                  <span className="mt-auto pt-3 text-[14px] font-medium opacity-70">{plural(s.positions.length, FAMILY[family].thing)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {(d.description || d.history) && (
        <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 md:gap-16 md:py-20">
          {d.description && (
            <section>
              <h2 className="font-display text-[clamp(24px,2.6vw,34px)] leading-[1.15] font-medium">О колоде</h2>
              <div className="prose-dream mt-5" dangerouslySetInnerHTML={{ __html: mdToHtml(d.description, link) }} />
            </section>
          )}
          {d.history && (
            <section>
              <h2 className="font-display text-[clamp(24px,2.6vw,34px)] leading-[1.15] font-medium">История</h2>
              <div className="prose-dream mt-5" dangerouslySetInnerHTML={{ __html: mdToHtml(d.history, link) }} />
            </section>
          )}
        </div>
      )}

      <div id="karty" className="scroll-mt-20 border-t-2 border-ink">
        {groups.map((g) => {
          const cards = d.cards.filter((c) => c.group === g.slug);
          return (
            <section key={g.slug} className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 md:py-16">
              <h2 className="font-display text-[clamp(24px,2.6vw,34px)] leading-[1.15] font-medium">{groups.length > 1 || g.name !== "Карты" ? g.name : family === "runes" ? "Руны" : "Карты"}</h2>
              {g.note && <p className="mt-2 max-w-[60ch] text-[16px] leading-[1.5] text-ink-2">{g.note}</p>}
              <ul className={`mt-8 grid gap-1 ${family === "runes" ? "grid-cols-3 min-[480px]:grid-cols-4 sm:grid-cols-6 lg:grid-cols-8" : "grid-cols-2 min-[480px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7"}`}>
                {cards.map((c) => (
                  <li key={c.slug}>
                    <Link href={cardHref(d, c.slug)} className="group flex h-full flex-col gap-3 bg-raised p-3 pb-4 transition-colors duration-150 hover:bg-ink hover:text-bg">
                      <DeckFace look={d} card={c} />
                      <span className="text-center text-[15px] leading-[1.3] font-medium">{c.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Shell>
  );
}

/* ---------- card ---------- */

export function cardParams(family: Family) {
  return decksOf(family)
    .filter((d) => d.slug !== RWS)
    .flatMap((d) => d.cards.map((c) => ({ deck: d.slug, card: c.slug })));
}

export function cardMeta(family: Family, deck: string, card: string): Metadata {
  const d = getDeck(deck, family);
  const c = d?.cards.find((x) => x.slug === card);
  if (!d || !c) return {};
  const what = family === "runes" ? "значение руны" : "значение карты";
  return { title: `${c.name}: ${what} — ${d.name}`, description: mdToPlain(c.upright).slice(0, 170) };
}

export function CardPage({ family, deck, card }: { family: Family; deck: string; card: string }) {
  const d = getDeck(deck, family);
  const c = d?.cards.find((x) => x.slug === card);
  if (!d || !c || d.slug === RWS) notFound();
  const i = d.cards.indexOf(c);
  const prev = d.cards[(i + d.cards.length - 1) % d.cards.length];
  const next = d.cards[(i + 1) % d.cards.length];
  const group = groupsOf(d).find((g) => g.slug === c.group);
  const sections: [string, string][] = [
    [d.reversals ? "Прямое положение" : "Значение", c.upright],
    ["Перевёрнутое положение", d.reversals ? c.reversed : ""],
    ["Совет", c.advice],
  ];
  return (
    <Shell lang="ru">
      <Crumbs items={[...rootCrumbs(family), { href: deckHref(d), label: d.name }, { label: c.name }]} />
      <div className="mx-auto grid max-w-[1320px] gap-10 px-4 pt-8 pb-14 sm:px-6 md:grid-cols-[minmax(0,340px)_minmax(0,1fr)] md:gap-16 md:pt-12">
        <div className="mx-auto w-full max-w-[240px] md:sticky md:top-24 md:max-w-none md:self-start">
          <DeckFace look={d} card={c} priority />
        </div>
        <article className="max-w-[760px]">
          <p className="text-[15px] font-medium text-ink-2">
            {d.name}
            {group && group.name !== "Карты" ? ` · ${group.name}` : ""}
          </p>
          <h1 className="rise mt-2 font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium">{c.name}</h1>
          {c.keywords.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2">
              {c.keywords.map((k) => (
                <li key={k} className="inline-flex min-h-9 items-center rounded-full border-2 border-ink px-4 text-[15px] font-medium">
                  {k}
                </li>
              ))}
            </ul>
          )}
          {c.yes_no && (
            <p className="mt-6 inline-flex items-center gap-3 rounded-full bg-raised px-5 py-2 text-[16px]">
              В раскладе «да или нет»: <span className="font-semibold text-candle">{c.yes_no}</span>
            </p>
          )}
          {sections
            .filter(([, t]) => t.trim())
            .map(([h, t]) => (
              <section key={h} className="mt-10 border-t-2 border-ink pt-6">
                <h2 className="font-display text-[clamp(22px,2.4vw,30px)] leading-[1.15] font-medium">{h}</h2>
                <div className="prose-dream mt-4 max-w-[60ch]" dangerouslySetInnerHTML={{ __html: mdToHtml(t, link) }} />
              </section>
            ))}
          <div className="mt-12">
            <ButtonLink href={readHref(d, "tri-karty")}>
              Сделать расклад
              <ArrowRight className="size-[18px]" strokeWidth={2} />
            </ButtonLink>
          </div>
        </article>
      </div>
      <nav aria-label="Соседние карты" className="mx-auto grid max-w-[1320px] gap-3 px-4 pb-16 sm:grid-cols-2 sm:px-6">
        <Link href={cardHref(d, prev.slug)} className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-ink px-5 font-medium transition-colors duration-150 hover:bg-ink hover:text-bg">
          <ArrowLeft className="size-[18px]" strokeWidth={2} />
          {prev.name}
        </Link>
        <Link href={cardHref(d, next.slug)} className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-ink px-5 font-medium transition-colors duration-150 hover:bg-ink hover:text-bg sm:justify-end">
          {next.name}
          <ArrowRight className="size-[18px]" strokeWidth={2} />
        </Link>
      </nav>
    </Shell>
  );
}

/* ---------- reading ---------- */

export function readParams(family: Family) {
  const spreads = familySpreads(family);
  return decksOf(family)
    .filter((d) => d.slug !== RWS)
    .flatMap((d) => spreads.filter((s) => s.positions.length <= d.cards.length).map((s) => ({ deck: d.slug, spread: s.slug })));
}

export function readMeta(family: Family, deck: string, spread: string): Metadata {
  const d = getDeck(deck, family);
  const s = familySpreads(family).find((x) => x.slug === spread);
  if (!d || !s) return {};
  return { title: `${s.name} — ${d.name}: гадание онлайн`, description: s.description };
}

export function ReadPage({ family, deck, spread }: { family: Family; deck: string; spread: string }) {
  const d = getDeck(deck, family);
  const s = familySpreads(family).find((x) => x.slug === spread);
  if (!d || !s || d.slug === RWS) notFound();
  const others = familySpreads(family).filter((x) => x.slug !== s.slug);
  return (
    <Shell lang="ru">
      <Crumbs items={[...rootCrumbs(family), { href: deckHref(d), label: d.name }, { label: s.name }]} />
      <div className="mx-auto max-w-[1320px] px-4 pt-8 sm:px-6 md:pt-12">
        <p className="text-[15px] font-medium text-ink-2">{d.name}</p>
        <h1 className="rise mt-2 font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium">{s.name}</h1>
        <p className="mt-5 max-w-[60ch] text-[18px] leading-[1.5] text-ink-2">{s.description}</p>
      </div>
      <div className="mx-auto max-w-[1320px] px-4 pt-10 pb-14 sm:px-6 md:pt-12">
        <DeckReader deck={{ slug: d.slug, name: d.name, family: d.family, palette: d.palette, reversals: d.reversals }} cards={d.cards} spread={s} />
      </div>
      <section className="border-t-2 border-ink">
        <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 md:py-16">
          <h2 className="font-display text-[clamp(22px,2.4vw,30px)] leading-[1.15] font-medium">Другие расклады</h2>
          <ul className="mt-6 flex flex-wrap gap-2">
            {others.map((o) => (
              <li key={o.slug}>
                <ButtonLink href={readHref(d, o.slug)} variant="secondary">
                  {o.name}
                </ButtonLink>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </Shell>
  );
}
