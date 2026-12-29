import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import Shell from "@/components/Shell";
import { allEntries, getRu, ruLetters } from "@/lib/dreams";
import { moonAt } from "@/lib/moon";
import { allSigns } from "@/components/goroskop/data";
import { articles, rubrics, type Article } from "@/components/journal/data";
import { lunarDay } from "@/components/luna/data";
import { chip, link } from "@/components/ui";
import DayCard from "./DayCard";
import HomeRatings from "./HomeRatings";
import HomeSearch from "./HomeSearch";
import NatalQuick from "./NatalQuick";
import ParticleMoon from "./ParticleMoon";
import { SectionIcon } from "./SectionIcon";
import SignRing, { type RingSign } from "./SignRing";
import { SECTIONS } from "./sections";
import { ELS, SIGN_NAMES, SIGN_PREP, phasePath, skyAt } from "./sky";

const API = process.env.API_URL ?? "http://127.0.0.1:8787";
const TZ = "Europe/Moscow";
const SYNODIC = 29.530588853;
const wrap = "mx-auto max-w-[1320px] px-4 sm:px-6";
const h2 = "font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium";
const small = "text-[14px] leading-[1.45] text-ink-2";
const tapLink = `${link} inline-flex min-h-11 items-center`;

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(API + url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(4000) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

type Horo = { moon_sign?: string; phase_name?: string; signs?: { sign: string; headline: string }[] };
type MoonDay = {
  phase?: { name: string; illumination: number; waxing: boolean; fraction: number; index: number };
  sign?: { name: string };
  lunar_day?: number;
  lunar_days?: { n: number; start: string; end: string | null }[];
};

const PHASES = ["Новолуние", "Растущий серп", "Первая четверть", "Растущая Луна", "Полнолуние", "Убывающая Луна", "Последняя четверть", "Убывающий серп"];
const FEATURED = ["erazahan-xavic", "erazahan-hac", "erazahan-odz", "erazahan-harsaniq", "erazahan-katu", "erazahan-lusin", "erazahan-tun", "erazahan-dram", "erazahan-dzuk", "erazahan-manuk"];
const POPULAR = ["erazahan-odz", "erazahan-atam", "erazahan-harsaniq", "erazahan-dram", "erazahan-xavic"];

const clean = (s: string) => s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();
/** Old-book quote, plain explanation and the «why» paragraph of a translated entry. */
function bookParts(slug: string) {
  const tr = getRu(slug);
  if (!tr) return null;
  const quote = tr.text.match(/^>\s*(.+)$/m)?.[1];
  const paras = tr.text.split(/\n{2,}/).map((p) => p.trim()).filter((p) => p && !p.startsWith(">") && !p.startsWith("#"));
  if (!quote || !paras.length) return null;
  return { slug, title: tr.title, quote: clean(quote), explain: clean(paras[0]), why: paras[1] ? clean(paras[1]) : "" };
}
const phaseText = (i: number) => {
  try {
    const all = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "moon", "phases.json"), "utf8")) as { text: string }[];
    return all[i]?.text?.split(/(?<=\.)\s+/).slice(0, 2).join(" ") ?? "";
  } catch {
    return "";
  }
};
const minutes = (a: Article) => Math.max(1, Math.round(a.body.split(/\s+/).length / 180));
const minWord = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? "минута" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "минуты" : "минут");

function Poster({ i }: { i: number }) {
  const v = i % 3;
  return (
    <svg viewBox="0 0 400 300" className="block aspect-[4/3] h-auto w-full" aria-hidden>
      {v === 0 && (
        <>
          <rect width="400" height="300" fill="var(--lapis)" />
          <circle cx="200" cy="150" r="104" fill="var(--text)" />
          <path d="M200 46a104 104 0 0 1 0 208a44 104 0 0 0 0-208z" fill="var(--bg)" />
          <rect y="254" width="400" height="46" fill="var(--ochre)" />
        </>
      )}
      {v === 1 && (
        <>
          <rect width="400" height="300" fill="var(--raised)" />
          <path d="M110 300V150a90 90 0 0 1 180 0v150z" fill="var(--candle)" />
          <circle cx="200" cy="150" r="38" fill="var(--bg)" />
          <path d="M40 300V200a40 40 0 0 1 80 0M280 300V200a40 40 0 0 1 80 0" fill="none" stroke="var(--text)" strokeWidth="12" />
        </>
      )}
      {v === 2 && (
        <>
          <rect width="400" height="300" fill="var(--ochre)" />
          <circle cx="200" cy="150" r="60" fill="var(--text)" />
          <ellipse cx="200" cy="150" rx="150" ry="34" fill="none" stroke="var(--text)" strokeWidth="12" />
          <path d="M140 150a60 60 0 0 1 120 0z" fill="var(--text)" />
        </>
      )}
    </svg>
  );
}

export async function PortalHome() {
  const now = new Date();
  const [horo, md] = await Promise.all([getJson<Horo>("/api/horoscope/today"), getJson<MoonDay>("/api/moon/day")]);

  // Moon: the ephemeris API when it answers, the mean-phase formula otherwise.
  const mean = moonAt(now);
  const lit = md?.phase ? md.phase.illumination / 100 : mean.illumination;
  const waxing = md?.phase ? md.phase.waxing : mean.phase < 0.5;
  const fraction = md?.phase?.fraction ?? mean.phase;
  const phaseIdx = md?.phase?.index ?? mean.phaseIndex;
  const phaseName = md?.phase?.name ?? horo?.phase_name ?? PHASES[phaseIdx];
  const mskNow = now.toLocaleString("sv-SE", { timeZone: TZ }).replace(" ", "T").slice(0, 16);
  const lday = md?.lunar_days?.find((d) => d.start <= mskNow && (!d.end || mskNow < d.end))?.n ?? md?.lunar_day ?? mean.lunarDay;
  const sky = skyAt(now.getTime());
  const signFromApi = SIGN_NAMES.indexOf(md?.sign?.name ?? horo?.moon_sign ?? "");
  const moonSign = signFromApi >= 0 ? signFromApi : Math.floor(sky.moon / 30) % 12;
  // keep the marker inside the sign the ephemeris reports
  const moonLon = Math.floor(sky.moon / 30) % 12 === moonSign ? sky.moon : moonSign * 30 + 15;
  const toFull = (((0.5 - fraction) % 1) + 1) % 1 * SYNODIC;
  const toNew = (1 - fraction) * SYNODIC;
  const next = toFull < 1 || toFull > toNew ? { label: "До новолуния", days: toNew } : { label: "До полнолуния", days: toFull };
  const dayText = lunarDay(lday);

  const weekday = now.toLocaleDateString("ru-RU", { weekday: "long", timeZone: TZ });
  const dateLabel = `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${now.toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: TZ })}`;
  const doy = Math.floor(now.getTime() / 864e5);

  const heads = new Map((horo?.signs ?? []).map((s) => [s.sign, s.headline]));
  const signs: RingSign[] = allSigns().map((s, i) => ({ slug: s.slug, name: s.name, dates: s.dates, el: ELS[i % 4], headline: heads.get(s.slug) ?? "" }));

  const total = allEntries().length;
  const totalRu = total.toLocaleString("ru-RU");
  const popular = POPULAR.flatMap((slug) => {
    const tr = getRu(slug);
    return tr ? [{ slug, title: tr.title.toLowerCase() }] : [];
  });
  const book = bookParts(FEATURED[doy % FEATURED.length]) ?? FEATURED.map(bookParts).find(Boolean) ?? null;
  const letters = ruLetters();

  const all = articles();
  const seen = new Set<string>();
  const posts = [...all.filter((a) => (seen.has(a.rubric) ? false : (seen.add(a.rubric), true))), ...all].filter((a, i, arr) => arr.indexOf(a) === i).slice(0, 3);
  const rubs = rubrics().filter((r) => all.some((a) => a.rubric === r.slug));
  const rubTitle = (slug: string) => rubs.find((r) => r.slug === slug)?.title ?? "Журнал";

  return (
    <Shell lang="ru">
      {/* ═════════ Первый экран ═════════ */}
      <section aria-label="Сегодня" className="relative overflow-x-clip">
        <ParticleMoon lit={lit} waxing={waxing} />
        <div className={`${wrap} relative z-10 grid gap-12 pt-4 pb-14 md:grid-cols-2 md:gap-x-8 md:pt-6 md:pb-[72px] xl:grid-cols-[minmax(0,5fr)_minmax(0,4.6fr)_minmax(0,3fr)] xl:gap-10`}>
          <div className="pt-2 md:col-span-2 md:pt-4 xl:col-span-1">
            <div className="rise">
            <p className="mb-4 flex items-center gap-3 text-[15px] font-medium md:mb-6 md:text-[16px]">
              <svg viewBox="-14 -14 28 28" className="size-7 flex-none" aria-hidden>
                <circle r="13" fill="var(--text)" />
                <path d={phasePath(lit, 13)} transform={waxing ? undefined : "scale(-1 1)"} fill="var(--ochre)" />
              </svg>
              <span>
                {dateLabel} · Луна в {SIGN_PREP[moonSign]}, {lday}-й лунный день
              </span>
            </p>
            <h1 className="font-display text-[clamp(32px,4.1vw,58px)] leading-[1.06] font-medium">Сонник, гороскоп и карта дня</h1>
            <p className="mt-5 max-w-[44ch] text-[17px] leading-[1.5] text-ink-2 md:text-[18px]">
              Старый армянский сонник, который вырос в астрологический портал. Спросите про сон, выберите знак или посмотрите карту — всё работает прямо здесь.
            </p>
            </div>
            {/* outside .rise: a transformed ancestor would capture the bar pinned on phones */}
            <HomeSearch />
            <div className="fade">
            {popular.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="mr-1 text-[14px] text-ink-2">Часто ищут</span>
                {popular.map((p) => (
                  <Link key={p.slug} href={`/${p.slug}/`} className={chip}>
                    {p.title}
                  </Link>
                ))}
              </div>
            )}
            <p className={`${small} mt-6 max-w-[48ch]`}>В соннике {totalRu} толкований. К каждому — объяснение простыми словами, а сон целиком разберёт толкователь.</p>
            </div>
          </div>
          <div className="fade">
            <SignRing signs={signs} sun={sky.sun} moon={moonLon} lit={lit} waxing={waxing} />
          </div>
          <div className="fade md:self-center xl:self-start">
            <DayCard />
          </div>
        </div>
      </section>

      {/* ═════════ Натальная карта ═════════ */}
      <section aria-labelledby="h-natal" className={`${wrap} pb-14 md:pb-[88px]`}>
        <NatalQuick />
      </section>

      {/* ═════════ Луна ═════════ */}
      <section aria-labelledby="h-moon" className="bg-lapis text-bg [&_:focus-visible]:outline-bg">
        <div className={`${wrap} grid items-center gap-10 py-14 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-14 md:py-[88px]`}>
          <svg viewBox="-104 -104 208 208" className="mx-auto block h-auto w-full max-w-[240px] md:max-w-[420px]" role="img" aria-label={`Луна сегодня: ${phaseName.toLowerCase()}, освещено ${Math.round(lit * 100)} % диска`}>
            <circle r="100" fill="var(--text)" />
            <path d={phasePath(lit, 100)} transform={waxing ? undefined : "scale(-1 1)"} fill="var(--ochre)" />
          </svg>
          <div>
            <h2 id="h-moon" className={h2}>
              Луна сегодня — {phaseName.toLowerCase()} в {SIGN_PREP[moonSign]}
            </h2>
            <p className="mt-4 max-w-[52ch] text-[17px] leading-[1.5] text-bg/85 md:text-[18px]">{dayText?.character || phaseText(phaseIdx)}</p>
            <dl className="mt-8 grid grid-cols-2 gap-6 md:mt-10 md:grid-cols-4">
              {[
                ["Лунный день", `${lday}-й`],
                ["Освещённость", `${Math.round(lit * 100)} %`],
                ["Знак", SIGN_NAMES[moonSign]],
                [next.label, `${Math.max(1, Math.round(next.days))} дн.`],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[14px] text-bg/80">{k}</dt>
                  <dd className="mt-1 font-display text-[clamp(20px,2vw,28px)] leading-[1.15] font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-8 grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1 md:mt-10 md:grid-cols-[repeat(30,minmax(0,1fr))]" role="img" aria-label={`Фазы Луны по дням лунного месяца, сегодня ${lday}-й день`}>
              {Array.from({ length: 30 }, (_, i) => {
                const d = i + 1, age = d - 0.5, k = (1 - Math.cos((2 * Math.PI * age) / 29.53)) / 2, on = d === lday;
                return (
                  <svg key={d} viewBox="-14 -14 28 28" className="h-auto w-full" aria-hidden>
                    {on && <circle r="13" fill="none" stroke="var(--ochre)" strokeWidth="2" />}
                    <circle r={on ? 9 : 10} fill="var(--text)" />
                    <path d={phasePath(k, on ? 9 : 10)} fill={on ? "var(--ochre)" : "var(--bg)"} transform={age < 14.765 ? undefined : "scale(-1 1)"} />
                  </svg>
                );
              })}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4">
              <span className="text-[14px] leading-[1.45] text-bg/80">Лунный месяц по дням. Обведён сегодняшний.</span>
              <Link href="/luna/" className="inline-flex min-h-11 items-center font-medium text-ochre underline decoration-2 underline-offset-4 hover:decoration-[3px]">
                Лунный календарь
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ═════════ Сонник ═════════ */}
      <section aria-labelledby="h-son" className={`${wrap} py-14 md:py-[88px]`}>
        <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 md:mb-10">
          <div>
            <h2 id="h-son" className={h2}>
              Из старого сонника
            </h2>
            <p className="mt-3 max-w-[44ch] text-[17px] leading-[1.5] text-ink-2 md:text-[18px]">Слева — как написано в книге. Справа — что это значит сегодня.</p>
          </div>
          <Link href="/sonnik/" className={tapLink}>
            Все {totalRu} толкований
          </Link>
        </div>
        {book && (
          <div className="grid gap-1 md:grid-cols-2 md:gap-0">
            <div className="rounded-t-full bg-ochre px-[9%] pt-[26%] pb-8 md:pb-12">
              <h3 className="font-display text-[clamp(36px,5vw,64px)] leading-none font-medium">{book.title}</h3>
              <blockquote className="mt-6 text-[clamp(19px,1.8vw,24px)] leading-[1.35] font-medium">{book.quote}</blockquote>
            </div>
            <div className="rounded-t-full bg-raised px-[9%] pt-[26%] pb-8 md:pb-12">
              <p className="text-[14px] leading-[1.45]">Объяснение</p>
              <blockquote className="mt-2 text-[clamp(19px,1.8vw,24px)] leading-[1.35] font-medium">{book.explain}</blockquote>
              {book.why && <p className="mt-4 text-[16px] leading-[1.5]">{book.why}</p>}
              <Link href={`/${book.slug}/`} className={`${tapLink} mt-2`}>
                Читать толкование целиком
              </Link>
            </div>
          </div>
        )}
        {letters.length > 0 && (
          <nav aria-label="Сонник по алфавиту" className="mt-8 flex flex-wrap gap-1 md:mt-10">
            {letters.map((l) => (
              <Link key={l.letter} href={`/alphabet/${encodeURIComponent(l.letter)}/`} className="flex size-11 items-center justify-center rounded-full text-[16px] font-semibold transition-colors duration-150 hover:bg-ink hover:text-bg">
                {l.letter}
              </Link>
            ))}
          </nav>
        )}
      </section>

      {/* ═════════ Разделы ═════════ */}
      <section id="razdely" aria-labelledby="h-raz" className={`${wrap} scroll-mt-6 pb-14 md:pb-[88px]`}>
        <h2 id="h-raz" className={`${h2} mb-7 md:mb-10`}>
          Разделы
        </h2>
        <ul className="grid grid-cols-2 gap-1 md:grid-cols-3 xl:grid-cols-6">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <Link href={s.href} className="group flex h-full min-h-[176px] flex-col gap-2 bg-raised p-4 transition-colors duration-150 hover:bg-ink hover:text-bg md:min-h-[208px] md:p-6">
                <span className="mb-auto group-hover:hidden">
                  <SectionIcon id={s.id} />
                </span>
                <span className="mb-auto hidden group-hover:block">
                  <SectionIcon id={s.id} flip />
                </span>
                <b className="mt-6 font-display text-[15px] leading-[1.2] font-medium md:text-[17px]">{s.label}</b>
                <span className="min-h-[2.8em] text-[14px] leading-[1.4] text-ink-2 group-hover:text-bg/75">{s.id === "sonnik" ? `${totalRu} толкований от А до Я` : s.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ═════════ Журнал ═════════ */}
      {posts.length > 0 && (
        <section aria-labelledby="h-zh" className={`${wrap} pb-14 md:pb-[88px]`}>
          <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 md:mb-10">
            <h2 id="h-zh" className={h2}>
              Журнал
            </h2>
            <div className="flex flex-wrap gap-2">
              {rubs.map((r) => (
                <Link key={r.slug} href={`/zhurnal/${r.slug}/`} className={chip}>
                  {r.title}
                </Link>
              ))}
              <Link href="/zhurnal/" className={chip}>
                Все статьи
              </Link>
            </div>
          </div>
          <ul className="grid gap-10 md:grid-cols-3 md:gap-8">
            {posts.map((a, i) => (
              <li key={`${a.rubric}/${a.slug}`}>
                <Link href={`/zhurnal/${a.rubric}/${a.slug}/`} className="group block">
                  <Poster i={i} />
                  <span className={`${small} mt-4 block`}>
                    {rubTitle(a.rubric)} · {minutes(a)} {minWord(minutes(a))}
                  </span>
                  <h3 className="mt-2 text-[20px] leading-[1.3] font-semibold decoration-2 underline-offset-4 group-hover:underline">{a.title}</h3>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ═════════ Сообщество ═════════ */}
      <section aria-labelledby="h-com" className="bg-raised">
        <div className={`${wrap} py-14 md:py-[88px]`}>
          <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 md:mb-10">
            <div>
              <h2 id="h-com" className={h2}>
                Читатели оценивают и спорят
              </h2>
              <p className="mt-3 max-w-[48ch] text-[17px] leading-[1.5] text-ink-2 md:text-[18px]">Под каждым толкованием, статьёй и инструментом — оценки и комментарии. Оценить можно сразу, без входа.</p>
            </div>
            <Link href="/voiti/" className={tapLink}>
              Войти и участвовать
            </Link>
          </div>
          <HomeRatings />
        </div>
      </section>
    </Shell>
  );
}
