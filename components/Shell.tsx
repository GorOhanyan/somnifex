import Link from "next/link";
import { DOCS } from "@/lib/legal-docs";
import CookieNote, { CookieSettings } from "@/components/CookieNote";
import AdSlot, { YandexLoader } from "@/components/YandexAds";
import { t, type Lang } from "@/lib/i18n";
import PageCommunity from "./community/PageCommunity";
import ShellNav from "./home/ShellNav";
import { SECTIONS } from "./home/sections";

export const pre = (_l: Lang) => "";

export const NAV = [
  { href: "/goroskop/", label: "Гороскопы" },
  { href: "/natalnaya-karta/", label: "Натальная карта" },
  { href: "/taro/", label: "Таро" },
  { href: "/luna/", label: "Луна" },
  { href: "/sonnik/", label: "Сонник" },
  { href: "/zhurnal/", label: "Журнал" },
];

const FOOT_MORE = [
  { href: "/taro/karta-dnya/", label: "Карта дня" },
  { href: "/agent/", label: "Толкователь снов" },
  { href: "/alphabet/", label: "Сонник по алфавиту" },
  { href: "/o-proekte/", label: "О проекте" },
  { href: "/dokumenty/", label: "Документы" },
  { href: "/profil/", label: "Профиль" },
];

export default function Shell({ lang, children }: { lang: Lang; children: React.ReactNode; altHref?: string }) {
  const s = t[lang];
  const a = "inline-flex min-h-11 items-center underline-offset-4 hover:underline";
  return (
    <div className="contents [-webkit-tap-highlight-color:transparent]">
      <ShellNav nav={NAV} siteName={s.siteName} />
      <main className="flex-1">
        {children}
        <AdSlot className="mt-14" />
        <PageCommunity />
      </main>
      <footer className="mt-16 bg-ink text-bg md:mt-24 [&_:focus-visible]:outline-bg">
        <div className="mx-auto max-w-[1320px] px-4 pt-12 pb-8 sm:px-6 md:pt-16 md:pb-12">
          <div className="grid gap-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-14">
            <div>
              <p className="font-display text-[clamp(40px,6vw,88px)] leading-none font-medium text-ochre">
                Somnifex
              </p>
              <p className="mt-4 max-w-[40ch] text-[14px] leading-[1.45] text-bg/75">
                Somnifex по-латыни — «творец снов». Сайт начался с армянского сонника «Երազահան», и он до сих пор здесь, со всеми толкованиями.
              </p>
            </div>
            <nav aria-label="Все разделы" className="grid grid-cols-2 gap-x-8 text-[16px] sm:grid-cols-3">
              <ul>
                {SECTIONS.slice(0, 6).map((n) => (
                  <li key={n.href}>
                    <Link href={n.href} className={a}>
                      {n.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <ul>
                {SECTIONS.slice(6).map((n) => (
                  <li key={n.href}>
                    <Link href={n.href} className={a}>
                      {n.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <ul className="max-sm:col-span-2 max-sm:mt-4 max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-8 max-sm:border-t max-sm:border-bg/20 max-sm:pt-4">
                {FOOT_MORE.map((n) => (
                  <li key={n.href}>
                    <Link href={n.href} className={`${a} text-bg/75`}>
                      {n.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
          <div className="mt-10 border-t border-bg/20 pt-6 md:mt-12">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[14px]">
              {DOCS.map((d) => (
                <li key={d.slug}>
                  <Link href={`/dokumenty/${d.slug}/`} className={`${a} text-bg/75`}>
                    {d.short}
                  </Link>
                </li>
              ))}
              <li>
                <CookieSettings className={`${a} text-bg/75`} />
              </li>
            </ul>
            <p className="mt-4 flex gap-3 text-[14px] leading-[1.45] text-bg/75">
              <span className="shrink-0 self-start rounded-md border border-bg/40 px-1.5 text-[12px] leading-5 font-medium text-bg" title="Для лиц старше 16 лет">16+</span>
              <span>
                © {new Date().getFullYear()} {s.siteName}. {s.disclaimer}
              </span>
            </p>
          </div>
        </div>
        {/* room for the phone tab bar */}
        <div className="h-[calc(62px+env(safe-area-inset-bottom))] md:hidden [body:has([data-pinned-search])_&]:h-[calc(126px+env(safe-area-inset-bottom))]" />
      </footer>
      <CookieNote />
      <YandexLoader />
    </div>
  );
}
