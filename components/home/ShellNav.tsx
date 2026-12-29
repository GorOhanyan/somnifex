"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Layers, LayoutGrid, MoonStar, Orbit, UserRound, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MoonMark } from "../Moon";
import { SectionIcon } from "./SectionIcon";
import { SECTIONS, sectionAt } from "./sections";

type NavItem = { href: string; label: string };

const TABS = [
  { href: "/", label: "Главная", Icon: House, on: (p: string) => p === "/" },
  { href: "/goroskop/", label: "Гороскоп", Icon: Orbit, on: (p: string) => p.startsWith("/goroskop/") },
  { href: "/taro/", label: "Таро", Icon: Layers, on: (p: string) => p.startsWith("/taro/") },
  { href: "/sonnik/", label: "Сонник", Icon: MoonStar, on: (p: string) => /^\/(sonnik|alphabet|agent|erazahan-)/.test(p) },
];

const EXTRA = [
  { href: "/taro/karta-dnya/", label: "Карта дня" },
  { href: "/agent/", label: "Толкователь снов" },
  { href: "/alphabet/", label: "Сонник по алфавиту" },
  { href: "/o-proekte/", label: "О проекте" },
  { href: "/profil/", label: "Профиль" },
];

/** Header, the «Разделы» menu and the phone tab bar. */
export default function ShellNav({ nav, siteName }: { nav: NavItem[]; siteName: string }) {
  const raw = usePathname() || "/";
  const path = raw.endsWith("/") ? raw : raw + "/";
  const [open, setOpen] = useState(false);
  const head = useRef<HTMLElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const here = sectionAt(path);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!head.current?.contains(t) && !sheet.current?.contains(t) && !(t as Element).closest?.("[data-more]")) setOpen(false);
    };
    const phone = window.matchMedia("(max-width: 767px)").matches;
    if (phone) document.documentElement.style.overflow = "hidden";
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", down);
    return () => {
      document.documentElement.style.overflow = "";
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", down);
    };
  }, [open]);

  const tabbed = TABS.some((t) => t.on(path));
  const pill = "rounded-full px-3 py-3 text-[16px] font-medium transition-colors duration-150";

  return (
    <>
      <header ref={head} className="sticky top-0 z-40 border-b border-line bg-bg pt-[env(safe-area-inset-top)] md:relative md:border-0">
        <div className="mx-auto flex h-14 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 md:h-[88px] md:gap-6">
          <Link href="/" aria-label={`${siteName}, на главную`} className="flex min-h-11 min-w-0 items-center gap-2.5 md:gap-3">
            <MoonMark className="size-7 flex-none text-candle md:size-9" />
            <b className="truncate font-display text-[17px] leading-none font-medium md:text-[20px]">
              <span className={here ? "max-md:hidden" : ""}>{siteName}</span>
              {here && <span className="md:hidden">{here.label}</span>}
            </b>
          </Link>
          <nav aria-label="Основные разделы" className="hidden items-center gap-0.5 lg:flex">
            {nav.map((n) => {
              const on = path.startsWith(n.href);
              return (
                <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={`${pill} ${on ? "bg-ink text-bg" : "hover:bg-raised"}`}>
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="all-sections"
            onClick={() => setOpen((v) => !v)}
            className={`hidden min-h-11 items-center gap-2 rounded-full border-2 border-ink px-4 text-[15px] font-medium transition-colors duration-150 md:inline-flex ${open ? "bg-ink text-bg" : "hover:bg-ink hover:text-bg"}`}
          >
            {open ? <X className="size-[18px]" strokeWidth={2} /> : <LayoutGrid className="size-[18px]" strokeWidth={2} />}
            Разделы
          </button>
          <Link href="/profil/" aria-label="Профиль" className="-mr-2 flex size-11 flex-none items-center justify-center rounded-full active:bg-raised md:hidden">
            <UserRound className="size-5" strokeWidth={2} />
          </Link>
        </div>

        {open && (
          <div id="all-sections" className="rise absolute inset-x-0 top-full z-40 hidden px-4 sm:px-6 md:block">
            <div className="mx-auto max-w-[1272px] overflow-hidden rounded-3xl border-2 border-ink bg-bg">
              <ul className="grid grid-cols-3 gap-1 lg:grid-cols-6">
                {SECTIONS.map((s) => (
                  <li key={s.id}>
                    <Link href={s.href} className="group flex h-full min-h-[168px] flex-col gap-1.5 bg-raised p-5 transition-colors duration-150 hover:bg-ink hover:text-bg">
                      <span className="mb-auto group-hover:hidden">
                        <SectionIcon id={s.id} className="size-11" />
                      </span>
                      <span className="mb-auto hidden group-hover:block">
                        <SectionIcon id={s.id} className="size-11" flip />
                      </span>
                      <b className="mt-4 font-display text-[16px] leading-tight font-medium">{s.label}</b>
                      <span className="min-h-[2.8em] text-[14px] leading-[1.4] text-ink-2 group-hover:text-bg/75">{s.text}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-x-6 gap-y-1 border-t-2 border-ink px-5 py-3">
                {EXTRA.map((x) => (
                  <Link key={x.href} href={x.href} className="py-2 text-[15px] font-medium underline-offset-4 hover:underline">
                    {x.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Phone: all sections as a bottom sheet */}
      {open && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-ink/55 md:hidden" role="dialog" aria-modal="true" aria-label="Все разделы">
          <div ref={sheet} className="rise max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-[28px] border-t-2 border-ink bg-bg pb-[calc(12px+env(safe-area-inset-bottom))]">
            <div className="sticky top-0 z-10 flex items-center justify-between bg-bg py-2 pr-2 pl-5">
              <b className="font-display text-[20px] font-medium">Все разделы</b>
              <button type="button" aria-label="Закрыть" onClick={() => setOpen(false)} className="flex size-11 items-center justify-center rounded-full active:bg-raised">
                <X className="size-6" strokeWidth={2} />
              </button>
            </div>
            <ul className="grid grid-cols-2 gap-1 px-3">
              {SECTIONS.map((s) => {
                const on = s === here;
                return (
                  <li key={s.id}>
                    <Link href={s.href} aria-current={on ? "page" : undefined} className={`flex min-h-[112px] flex-col justify-between gap-3 p-4 ${on ? "bg-ink text-bg" : "bg-raised active:bg-line"}`}>
                      <SectionIcon id={s.id} className="size-9" flip={on} />
                      <b className="font-display text-[15px] leading-tight font-medium">{s.label}</b>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <ul className="mt-3 px-5">
              {EXTRA.map((x) => (
                <li key={x.href} className="border-t border-line first:border-0">
                  <Link href={x.href} className="flex min-h-12 items-center text-[16px] font-medium">
                    {x.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <nav aria-label="Навигация" className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-ink bg-bg pb-[env(safe-area-inset-bottom)] select-none md:hidden">
        <ul className="mx-auto grid h-[60px] max-w-[520px] grid-cols-5">
          {TABS.map(({ href, label, Icon, on }) => {
            const act = on(path) && !open;
            return (
              <li key={href}>
                <Link href={href} aria-current={act ? "page" : undefined} className="flex h-full flex-col items-center justify-center gap-0.5">
                  <span className={`flex h-7 w-14 items-center justify-center rounded-full transition-colors duration-150 ${act ? "bg-ink text-bg" : ""}`}>
                    <Icon className="size-5" strokeWidth={2} />
                  </span>
                  <span className={`text-[12px] leading-4 ${act ? "font-semibold" : "font-medium text-ink-2"}`}>{label}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" data-more aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex h-full w-full flex-col items-center justify-center gap-0.5">
              <span className={`flex h-7 w-14 items-center justify-center rounded-full transition-colors duration-150 ${open || !tabbed ? "bg-ink text-bg" : ""}`}>
                <LayoutGrid className="size-5" strokeWidth={2} />
              </span>
              <span className={`text-[12px] leading-4 ${open || !tabbed ? "font-semibold" : "font-medium text-ink-2"}`}>Ещё</span>
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
