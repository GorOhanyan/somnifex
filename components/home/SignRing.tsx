"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { link } from "../ui";
import { EL_FILL, EL_TEXT, P, SIGN_GEN, phasePath, polar, sector, type El } from "./sky";

export type RingSign = { slug: string; name: string; dates: string; el: El; headline: string };

const R = 236, r = 160, M = 198, MARK = 252;
const KEY = "erz-sign";

/** Twelve signs as a ring of tiles in element colours; Sun and Moon stand where they are today. */
export default function SignRing({ signs, sun, moon, lit, waxing }: { signs: RingSign[]; sun: number; moon: number; lit: number; waxing: boolean }) {
  const sunIdx = Math.floor(sun / 30) % 12;
  const [mine, setMine] = useState(sunIdx);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    try {
      const v = parseInt(localStorage.getItem(KEY) ?? "", 10);
      if (v >= 0 && v < 12) setMine(v);
    } catch {}
  }, []);
  const sel = hover ?? mine;
  const s = signs[sel];
  const remember = (i: number) => {
    try {
      localStorage.setItem(KEY, String(i));
    } catch {}
  };
  const [sx, sy] = polar(sun, MARK);
  const [mx, my] = polar(moon, MARK);

  return (
    <div>
      <div className="relative mx-auto max-w-[460px]">
        <svg viewBox="-266 -266 532 532" className="block h-auto w-full overflow-visible" role="group" aria-label="Двенадцать знаков зодиака. Выберите свой">
          <defs>
            {signs.map((_, i) => {
              const a0 = i * 30 + 0.8, a1 = (i + 1) * 30 - 0.8, bottom = i < 6, tr = bottom ? M + 6 : M - 6;
              return <path key={i} id={`sr-tp${i}`} d={bottom ? `M${P(a0, tr)}A${tr} ${tr} 0 0 0 ${P(a1, tr)}` : `M${P(a1, tr)}A${tr} ${tr} 0 0 1 ${P(a0, tr)}`} />;
            })}
          </defs>
          <circle r={r - 8} fill="none" stroke="var(--text)" strokeWidth="2" />
          {signs.map((g, i) => {
            const ac = i * 30 + 15, on = i === sel;
            const [dx, dy] = polar(ac, on ? 9 : 0);
            return (
              <Link
                key={g.slug}
                href={`/goroskop/${g.slug}/`}
                aria-label={`${g.name}, ${g.dates}. Гороскоп на сегодня`}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onClick={() => remember(i)}
                className="outline-none [&:focus-visible>path]:stroke-ink [&:focus-visible>path]:[stroke-width:4]"
              >
                <g style={{ transform: `translate(${dx}px, ${dy}px)`, transition: "transform 200ms var(--ease)" }}>
                  <path d={sector(i * 30 + 0.8, (i + 1) * 30 - 0.8, R, r)} fill={EL_FILL[g.el]} />
                  <text fill={EL_TEXT[g.el]} textAnchor="middle" className="pointer-events-none text-[19px] font-semibold md:text-[17px]">
                    <textPath href={`#sr-tp${i}`} startOffset="50%">
                      {g.name}
                    </textPath>
                  </text>
                </g>
              </Link>
            );
          })}
          <g transform={`translate(${sx} ${sy})`}>
            <circle r="11" fill="var(--ochre)" stroke="var(--text)" strokeWidth="2.5" />
          </g>
          <g transform={`translate(${mx} ${my})`}>
            <circle r="11" fill="var(--text)" stroke="var(--bg)" strokeWidth="2.5" />
            <path d={phasePath(lit, 9)} transform={waxing ? undefined : "scale(-1 1)"} fill="var(--bg)" />
          </g>
        </svg>
        {/* the particle moon gathers here */}
        <div data-moon-slot aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 aspect-square w-[57%] -translate-x-1/2 -translate-y-1/2" />
      </div>

      <div className="mt-5 text-center" aria-live="polite">
        <p className="font-display text-[20px] leading-tight font-medium">
          {s.name}
          <span className="ml-2 font-sans text-[14px] font-normal text-ink-2">{s.dates}</span>
        </p>
        <p className="mx-auto mt-2 min-h-[2.7em] max-w-[30ch] text-[18px] leading-[1.35] font-medium">{s.headline || "Прогноз на сегодня по вашему знаку"}</p>
        <Link href={`/goroskop/${s.slug}/`} onClick={() => remember(sel)} className={`${link} mt-1 inline-flex min-h-11 items-center`}>
          {s.name}: гороскоп на сегодня
        </Link>
      </div>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-1 text-[14px] text-ink-2">
        <li className="flex items-center gap-2">
          <svg viewBox="-9 -9 18 18" className="size-4" aria-hidden>
            <circle r="6.5" fill="var(--ochre)" stroke="var(--text)" strokeWidth="2" />
          </svg>
          Солнце — {Math.floor(sun % 30)}° {SIGN_GEN[sunIdx]}
        </li>
        <li className="flex items-center gap-2">
          <svg viewBox="-9 -9 18 18" className="size-4" aria-hidden>
            <circle r="8" fill="var(--text)" />
            <path d={phasePath(lit, 8)} transform={waxing ? undefined : "scale(-1 1)"} fill="var(--bg)" />
          </svg>
          Луна — {Math.floor(moon % 30)}° {SIGN_GEN[Math.floor(moon / 30) % 12]}
        </li>
      </ul>
    </div>
  );
}
