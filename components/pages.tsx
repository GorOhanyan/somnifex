import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { allEntries, getEntry, hasRu, hyLetters, latest, renderHtml, ruLetters, titleOf, type Entry } from "@/lib/dreams";
import { t, type Lang } from "@/lib/i18n";
import Shell, { pre } from "./Shell";
import SearchBox from "./SearchBox";
import DreamChat from "./DreamChat";
import AskBox from "./AskBox";
import AdSlot from "./YandexAds";
import { btnPrimary, chip } from "./ui";

const plural = (n: number) => {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? "толкование" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "толкования" : "толкований";
};
const fmt = (n: number, lang: Lang) => n.toLocaleString(lang === "ru" ? "ru-RU" : "hy-AM");
/** "Երազահան Ատամ․ Erazahan Atam" -> "Ատամ" for compact lists */
const short = (title: string) => title.replace(/^Երազահան\s+/, "").replace(/[․.]\s*Erazahan.*$/i, "").trim();

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-[1320px] px-4 sm:px-6 ${className}`}>{children}</div>;
}

export function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <h2 className="font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">{children}</h2>
      {aside}
    </div>
  );
}

export function EntryRows({ items, lang, cols = 3 }: { items: Entry[]; lang: Lang; cols?: 2 | 3 }) {
  return (
    <ul className={`grid gap-x-10 sm:grid-cols-2 ${cols === 3 ? "lg:grid-cols-3" : ""}`}>
      {items.map((e) => (
        <li key={e.slug} className="border-b-2 border-ink/15">
          <Link
            href={`${pre(lang)}/${e.slug}/`}
            className="group flex min-h-12 items-center justify-between gap-3 py-2 text-[17px] font-medium text-ink transition-colors duration-150 hover:text-candle"
          >
            <span className="truncate">{lang === "ru" && hasRu(e.slug) ? titleOf(e, lang) : short(e.title)}</span>
            <ArrowRight className="size-[18px] shrink-0 text-candle opacity-0 transition-opacity duration-150 group-hover:opacity-100" strokeWidth={2} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Letters as ink circles, like concept B. */
function Alphabet({ lang, active }: { lang: Lang; active?: string }) {
  const items =
    lang === "ru"
      ? ruLetters().map((l) => ({ href: `/alphabet/${encodeURIComponent(l.letter)}/`, label: l.letter, key: l.letter, n: l.slugs.length }))
      : hyLetters().map((l) => ({
          href: `/erazahan-online/${l.slug}/`,
          label: l.label.replace(/^Տառ\s*/, "").slice(0, 2),
          key: l.slug,
          n: l.slugs.length,
        }));
  if (!items.length) return null;
  return (
    <nav aria-label={t[lang].alphabetTitle} className="flex flex-wrap gap-1">
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          title={`${i.n}`}
          aria-current={i.key === active ? "page" : undefined}
          className={`grid size-11 place-items-center rounded-full font-display text-[17px] font-medium transition-colors duration-150 sm:size-12 ${
            i.key === active ? "bg-candle text-on-accent" : "text-ink hover:bg-ink hover:text-bg"
          }`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

/** Open book: two arches, ochre page with a sun and a paper page with lines of text. */
function BookVisual() {
  return (
    <svg viewBox="0 0 400 340" className="block h-auto w-full" aria-hidden>
      <path d="M4 336V200a98 98 0 0 1 196 0v136z" fill="#DFA325" />
      <path d="M204 336V200a98 98 0 0 1 196 0v136z" fill="#E8DCC5" />
      <circle cx="102" cy="190" r="34" fill="#C93A1C" />
      <path d="M102 156a34 34 0 0 1 0 68z" fill="#17162B" />
      <path d="M244 214h112M244 238h112M244 262h76" stroke="#17162B" strokeWidth="6" strokeLinecap="round" />
      <circle cx="300" cy="170" r="16" fill="#2342A6" />
    </svg>
  );
}

const POPULAR = ["erazahan-odz", "erazahan-atam", "erazahan-dram", "erazahan-harsaniq", "erazahan-mah", "erazahan-katu", "erazahan-aryun", "erazahan-dzuk", "erazahan-tun", "erazahan-shun", "erazahan-gayl", "erazahan-xavic"];
const TILE = [
  "bg-lapis text-bg hover:bg-ink",
  "bg-ochre text-ink hover:bg-ink hover:text-bg",
  "bg-candle text-on-accent hover:bg-ink",
  "bg-raised text-ink hover:bg-ink hover:text-bg",
];

export function SonnikPage({ lang }: { lang: Lang }) {
  const s = t[lang];
  const total = allEntries().length;
  const popular = POPULAR.map((x) => getEntry(x)).filter((x): x is Entry => !!x && (lang === "hy" || hasRu(x.slug)));
  return (
    <Shell lang={lang}>
      <Container className="grid items-center gap-10 pt-8 pb-14 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:pt-12 md:pb-20">
        <div className="rise">
          <h1 className="font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium text-balance">{s.heroTitle}</h1>
          <p className="mt-5 max-w-[46ch] text-[18px] leading-[1.5] text-ink-2">{s.heroLead(fmt(total, lang))}</p>
          <div className="mt-8 max-w-[560px]">
            <SearchBox lang={lang} placeholder={s.search} hint={s.searchHint} />
          </div>
          {popular.length > 0 && (
            <ul className="mt-5 flex max-w-[560px] flex-wrap gap-2">
              {popular.slice(0, 6).map((e) => (
                <li key={e.slug}>
                  <Link href={`${pre(lang)}/${e.slug}/`} className={chip}>
                    {lang === "ru" ? titleOf(e, lang).toLowerCase() : short(e.title)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="fade mx-auto w-full max-w-[420px] md:max-w-none">
          <BookVisual />
        </div>
      </Container>

      {popular.length > 0 && (
        <Container className="pb-16 md:pb-20">
          <SectionTitle>{lang === "ru" ? "Что снится чаще всего" : s.latest}</SectionTitle>
          <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-4">
            {popular.map((e, i) => (
              <li key={e.slug}>
                <Link
                  href={`${pre(lang)}/${e.slug}/`}
                  className={`flex min-h-[132px] items-end p-5 font-display text-[clamp(18px,1.8vw,24px)] leading-[1.15] font-medium transition-colors duration-150 sm:min-h-[168px] ${TILE[(i + Math.floor(i / 4)) % 4]} ${i % 4 === 0 ? "rounded-tl-3xl" : ""}`}
                >
                  {lang === "ru" ? titleOf(e, lang) : short(e.title)}
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      )}

      {(lang === "hy" || ruLetters().length > 0) && (
        <section className="bg-ochre">
          <Container className="py-14 md:py-20">
            <SectionTitle>{s.alphabetTitle}</SectionTitle>
            <Alphabet lang={lang} />
          </Container>
        </section>
      )}

      <section className="bg-lapis text-bg">
        <Container className="grid gap-8 py-14 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:items-center md:py-20">
          <div>
            <h2 className="font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">{s.agentTitle}</h2>
            <p className="mt-4 max-w-[46ch] text-[17px] leading-[1.5] opacity-85">{s.agentLead}</p>
          </div>
          <AskBox lang={lang} placeholder={s.agentPlaceholder} button={s.agentGo} />
        </Container>
      </section>

      <Container className="py-14 md:py-20">
        <SectionTitle>{s.latest}</SectionTitle>
        <EntryRows items={latest(18, lang)} lang={lang} />
      </Container>
    </Shell>
  );
}

export function EntryPage({ lang, slug }: { lang: Lang; slug: string }) {
  const e = getEntry(slug)!;
  const s = t[lang];
  const translated = lang === "hy" || hasRu(slug);
  const rel = e.related
    .map((r) => getEntry(r))
    .filter((x): x is Entry => !!x && x.slug !== slug)
    .slice(0, 12);
  const title = titleOf(e, lang);
  const letter = title.charAt(0).toUpperCase().replace("Ё", "Е");
  return (
    <Shell lang={lang}>
      <article className="mx-auto max-w-[820px] px-4 pt-8 pb-4 sm:px-6 md:pt-12">
        <nav aria-label="breadcrumbs" className="flex flex-wrap items-center gap-2 text-[15px] text-ink-2">
          <Link href={`${pre(lang)}/sonnik/`} className="font-medium underline decoration-2 underline-offset-4 decoration-ink/20 hover:decoration-candle">
            {s.alphabet === "Алфавит" ? "Сонник" : s.siteName}
          </Link>
          <span aria-hidden>/</span>
          {lang === "ru" && hasRu(slug) ? (
            <Link href={`/alphabet/${encodeURIComponent(letter)}/`} className="font-medium underline decoration-2 underline-offset-4 decoration-ink/20 hover:decoration-candle">
              {letter}
            </Link>
          ) : (
            <span>{e.letter}</span>
          )}
        </nav>
        <div className="rise mt-6 flex items-start gap-4 md:gap-6">
          <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-candle font-display text-[26px] font-medium text-on-accent md:size-20 md:text-[36px]">
            {lang === "ru" ? letter : e.letter}
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium text-balance break-words">{title}</h1>
          </div>
        </div>
        {!translated && <p className="mt-8 rounded-2xl bg-raised px-5 py-4 text-[15px] leading-6 text-ink-2">{s.translating}</p>}
        <div className="prose-dream mt-10" lang={translated ? lang : "hy"} dangerouslySetInnerHTML={{ __html: renderHtml(e, lang) }} />
      </article>
      <AdSlot slot={1} className="mt-12" />

      {rel.length > 0 && (
        <section className="mx-auto max-w-[820px] px-4 pt-14 sm:px-6">
          <h2 className="mb-5 font-display text-[clamp(22px,2.4vw,30px)] font-medium">{s.related}</h2>
          <ul className="flex flex-wrap gap-2">
            {rel.map((r) => (
              <li key={r.slug}>
                <Link href={`${pre(lang)}/${r.slug}/`} className={chip}>
                  {lang === "ru" && hasRu(r.slug) ? titleOf(r, lang) : short(r.title)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mx-auto max-w-[820px] px-4 pt-14 pb-14 sm:px-6">
        <section className="flex flex-col gap-5 rounded-t-[120px] rounded-b-3xl bg-lapis p-8 pt-14 text-bg sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:rounded-t-3xl sm:rounded-tl-[96px] sm:p-10 sm:pt-10">
          <div>
            <p className="font-display text-[clamp(22px,2.4vw,28px)] leading-[1.15] font-medium">{s.askCta}</p>
            <p className="mt-2 max-w-[36ch] text-[16px] leading-[1.5] opacity-85">{s.askCtaLead}</p>
          </div>
          <Link href={`${pre(lang)}/agent/`} className={`${btnPrimary} shrink-0`}>
            {s.agent}
            <ArrowRight className="size-[18px]" strokeWidth={2} />
          </Link>
        </section>
      </div>
    </Shell>
  );
}

export function ListPage({ lang, title, slugs, active }: { lang: Lang; title: string; slugs: string[]; active?: string }) {
  const items = slugs.map((x) => getEntry(x)).filter((x): x is Entry => !!x);
  return (
    <Shell lang={lang}>
      <Container className="pt-8 md:pt-12">
        <div className="rise flex items-center gap-5">
          {active && (
            <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full bg-candle font-display text-[30px] font-medium text-on-accent md:size-24 md:text-[44px]">
              {active.slice(0, 2)}
            </span>
          )}
          <div>
            <h1 className="font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium text-balance">{title}</h1>
            <p className="mt-2 text-[16px] text-ink-2 tabular-nums">
              {fmt(items.length, lang)} {lang === "ru" ? plural(items.length) : t[lang].entries}
            </p>
          </div>
        </div>
        <div className="mt-8 rounded-3xl bg-ochre p-3 sm:p-5">
          <Alphabet lang={lang} active={active} />
        </div>
        <div className="mt-10 pb-14 md:mt-12 md:pb-20">
          <EntryRows items={items} lang={lang} />
        </div>
      </Container>
    </Shell>
  );
}

export function AgentPage({ lang, q, send }: { lang: Lang; q?: string; send?: boolean }) {
  const s = t[lang];
  return (
    <Shell lang={lang}>
      <div className="mx-auto grid max-w-[1320px] gap-10 px-4 pt-8 pb-16 sm:px-6 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] md:pt-12">
        <div className="rise">
          <svg viewBox="0 0 120 120" className="mb-6 size-20 md:size-28" aria-hidden>
            <path d="M6 114V60a54 54 0 0 1 108 0v54z" fill="#2342A6" />
            <circle cx="60" cy="58" r="22" fill="#17162B" />
            <path d="M60 36a22 22 0 0 1 0 44a9 22 0 0 0 0-44z" fill="#DFA325" />
          </svg>
          <h1 className="font-display text-[clamp(32px,4.4vw,60px)] leading-[1.06] font-medium text-balance">{s.agentTitle}</h1>
          <p className="mt-5 max-w-[40ch] text-[18px] leading-[1.5] text-ink-2">{s.agentLead}</p>
          <p className="mt-6 max-w-[44ch] text-[15px] leading-6 text-ink-3">{s.disclaimer}</p>
        </div>
        <div className="min-w-0 md:pt-2">
          <DreamChat lang={lang} initial={q ?? ""} autoSend={!!send && !!q} />
        </div>
      </div>
    </Shell>
  );
}
