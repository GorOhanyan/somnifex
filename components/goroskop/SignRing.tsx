import Link from "next/link";
import { EL_FILL, EL_OF, EL_ON } from "./elements";
import type { SignSlug } from "./data";

const R = 220, r = 128, M = 174;
const rad = Math.PI / 180;
const pt = (deg: number, rr: number) => `${(rr * Math.cos(deg * rad)).toFixed(2)} ${(-rr * Math.sin(deg * rad)).toFixed(2)}`;

/** Ring of 12 sign tiles coloured by element; every tile is a link. Aries starts at 180deg and goes under the ring like concept B. */
export default function SignRing({ items }: { items: { slug: SignSlug; name: string; dates: string }[] }) {
  return (
    <svg viewBox="-230 -230 460 460" className="h-auto w-full" role="group" aria-label="Двенадцать знаков зодиака">
      {items.map((s, i) => {
        const a0 = 180 + i * 30 + 0.8, a1 = 180 + (i + 1) * 30 - 0.8, ac = 180 + i * 30 + 15;
        const el = EL_OF[s.slug];
        const [cx, cy] = pt(ac, M).split(" ").map(Number);
        return (
          <Link key={s.slug} href={`/goroskop/${s.slug}/`} aria-label={`${s.name}, ${s.dates}`} className="sec">
            <path d={`M${pt(a0, R)}A${R} ${R} 0 0 0 ${pt(a1, R)}L${pt(a1, r)}A${r} ${r} 0 0 1 ${pt(a0, r)}Z`} fill={EL_FILL[el]} className="transition-opacity duration-150 hover:opacity-85" />
            <text x={cx} y={cy + 5} textAnchor="middle" fontSize="15" fontWeight="600" fill={EL_ON[el]} className="pointer-events-none">
              {s.name}
            </text>
          </Link>
        );
      })}
      <circle r="92" fill="var(--raised)" />
      <circle r="44" fill="var(--ochre)" />
      <path d="M-44 0A44 44 0 0 1 44 0Z" fill="var(--text)" />
    </svg>
  );
}
