import type { SectionId } from "./sections";

const INK = "var(--text)", C = "var(--candle)", L = "var(--lapis)", O = "var(--ochre)", P = "var(--bg)";
const rad = Math.PI / 180;
const pt = (deg: number, r: number) => `${(28 - r * Math.cos(deg * rad)).toFixed(2)} ${(28 + r * Math.sin(deg * rad)).toFixed(2)}`;

/** Poster pictogram of a section. `flip` = drawn on an ink background (ink parts turn to paper). */
export function SectionIcon({ id, flip = false, className = "size-14" }: { id: SectionId; flip?: boolean; className?: string }) {
  const k = flip ? P : INK;
  const ks = { fill: "none", stroke: k, strokeWidth: 2.5 } as const;
  return (
    <svg viewBox="0 0 56 56" className={`flex-none ${className}`} aria-hidden>
      {id === "goroskop" &&
        Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            fill={[C, O, k, L][i % 4]}
            d={`M${pt(i * 30 + 3, 26)}A26 26 0 0 0 ${pt(i * 30 + 27, 26)}L${pt(i * 30 + 27, 14)}A14 14 0 0 1 ${pt(i * 30 + 3, 14)}Z`}
          />
        ))}
      {id === "natal" && (
        <>
          <circle cx="28" cy="28" r="25" {...ks} />
          <path d="M28 3v50M3 28h50" {...ks} />
          <path d="M28 8l17.3 30H10.7z" fill={C} />
        </>
      )}
      {id === "taro" && (
        <>
          <path d="M10 54V22a18 18 0 0 1 36 0v32z" fill={L} />
          <circle cx="28" cy="24" r="8" fill={O} />
        </>
      )}
      {id === "luna" && (
        <>
          <circle cx="28" cy="28" r="25" fill={k} />
          <path d="M28 3a25 25 0 0 1 0 50z" fill={O} />
        </>
      )}
      {id === "sonnik" && (
        <>
          <path d="M2 54V26a13 13 0 0 1 26 0v28z" fill={O} />
          <path d="M28 54V26a13 13 0 0 1 26 0v28z" fill={C} />
        </>
      )}
      {id === "zhurnal" && (
        <>
          <rect x="4" y="4" width="48" height="20" fill={L} />
          <path d="M4 34h48M4 43h48M4 52h30" {...ks} />
        </>
      )}
      {id === "imena" && (
        <>
          <circle cx="28" cy="28" r="25" fill={C} />
          <path d="M17 42l11-28 11 28M21 33h14" fill="none" stroke={P} strokeWidth="3.5" />
        </>
      )}
      {id === "runy" && (
        <>
          <path d="M6 54V14a22 22 0 0 1 44 0v40z" fill={O} />
          <path d="M22 14v34M22 22l12-8M22 32l12-8" fill="none" stroke={k} strokeWidth="4" />
        </>
      )}
      {id === "orakuly" && (
        <>
          <rect x="4" y="12" width="26" height="40" fill={L} transform="rotate(-10 17 32)" />
          <rect x="24" y="6" width="26" height="40" fill={C} />
          <circle cx="37" cy="26" r="6" fill={P} />
        </>
      )}
      {id === "gadaniya" && (
        <>
          <rect x="4" y="4" width="48" height="48" {...ks} />
          <circle cx="16" cy="16" r="5" fill={k} />
          <circle cx="28" cy="28" r="5" fill={C} />
          <circle cx="40" cy="40" r="5" fill={k} />
        </>
      )}
      {id === "daty" && (
        <>
          <path d="M4 4h48v48H4zM4 20h48M4 36h48M20 4v48M36 4v48" {...ks} />
          <rect x="20" y="20" width="16" height="16" fill={O} />
        </>
      )}
      {id === "para" && (
        <>
          <circle cx="20" cy="28" r="17" fill={L} />
          <circle cx="36" cy="28" r="17" fill={C} />
          <path d="M28 13a17 17 0 0 1 0 30a17 17 0 0 1 0-30z" fill={k} />
        </>
      )}
    </svg>
  );
}
