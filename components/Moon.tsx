"use client";
import { useEffect, useState } from "react";
import { litPath, moonAt } from "@/lib/moon";
import { t, type Lang } from "@/lib/i18n";

/** Today's real moon, drawn in its current phase. */
export function MoonDisc({ size = 320 }: { size?: number }) {
  const [phase, setPhase] = useState<number | null>(null);
  useEffect(() => setPhase(moonAt(new Date()).phase), []);
  const c = 100, r = 92;
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className="block h-auto max-w-full" aria-hidden>
      <defs>
        <radialGradient id="mSurface" cx="38%" cy="34%" r="75%">
          <stop offset="0%" stopColor="#f4efe3" />
          <stop offset="55%" stopColor="#ddd6c6" />
          <stop offset="100%" stopColor="#a9a293" />
        </radialGradient>
        <radialGradient id="mCrater" cx="40%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#9c9586" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#9c9586" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="mDark" cx="50%" cy="50%" r="50%">
          <stop offset="80%" stopColor="#141824" />
          <stop offset="100%" stopColor="#0f121b" />
        </radialGradient>
        <clipPath id="mLit">{phase !== null && <path d={litPath(phase, c, r)} />}</clipPath>
      </defs>
      <circle cx={c} cy={c} r={r} fill="url(#mDark)" />
      <circle cx={c} cy={c} r={r} fill="none" stroke="rgb(238 240 245 / 0.06)" />
      <g
        clipPath="url(#mLit)"
        style={{ opacity: phase === null ? 0 : 1, transition: "opacity 600ms cubic-bezier(0.22,1,0.36,1)" }}
      >
        <circle cx={c} cy={c} r={r} fill="url(#mSurface)" />
        <ellipse cx="72" cy="78" rx="26" ry="22" fill="url(#mCrater)" />
        <ellipse cx="118" cy="62" rx="18" ry="14" fill="url(#mCrater)" />
        <ellipse cx="128" cy="118" rx="30" ry="24" fill="url(#mCrater)" />
        <ellipse cx="80" cy="136" rx="16" ry="13" fill="url(#mCrater)" />
        <circle cx="104" cy="96" r="6" fill="url(#mCrater)" />
        <circle cx="146" cy="88" r="5" fill="url(#mCrater)" />
        <circle cx="58" cy="112" r="4" fill="url(#mCrater)" />
      </g>
    </svg>
  );
}

/** Phase name index with the Moon section's thresholds: quarters and new/full moon are ±6° of elongation. */
function phaseIdx(phase: number) {
  const e = phase * 360;
  if (e < 6 || e >= 354) return 0;
  if (e < 84) return 1;
  if (e <= 96) return 2;
  if (e < 174) return 3;
  if (e <= 186) return 4;
  if (e < 264) return 5;
  if (e <= 276) return 6;
  return 7;
}

export function MoonCaption({ lang }: { lang: Lang }) {
  const [m, setM] = useState<ReturnType<typeof moonAt> | null>(null);
  useEffect(() => setM(moonAt(new Date())), []);
  const s = t[lang];
  return (
    <p className="h-5 text-sm text-ink-3 tabular-nums">
      {m && (
        <span className="fade">
          {s.today}: {s.phases[phaseIdx(m.phase)]} · {s.lunarDay(m.lunarDay)}
        </span>
      )}
    </p>
  );
}

/** Brand mark: the eternity sign reduced to eight half-discs. */
export function MoonMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-52 -52 104 104" className={className} aria-hidden>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <path key={a} d="M0 0A25 25 0 0 1 50 0Z" transform={`rotate(${a})`} fill="currentColor" />
      ))}
    </svg>
  );
}
