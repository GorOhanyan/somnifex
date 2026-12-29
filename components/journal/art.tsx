// Generated flat covers and layout helpers for the journal sections («Миниатюра»).
import type { ReactNode } from "react";

export const PAL = {
  lapis: "var(--lapis)",
  cinnabar: "var(--candle)",
  ochre: "var(--ochre)",
  ink: "var(--text)",
  paper: "var(--bg)",
  paper2: "var(--raised)",
  card: "var(--card)",
};
const BG = [PAL.lapis, PAL.ochre, PAL.cinnabar, PAL.ink, PAL.paper2];
// contrasting shape colours per background index
const FG: string[][] = [
  [PAL.ochre, PAL.cinnabar, PAL.paper],
  [PAL.lapis, PAL.cinnabar, PAL.ink],
  [PAL.ochre, PAL.paper, PAL.ink],
  [PAL.ochre, PAL.cinnabar, PAL.paper],
  [PAL.lapis, PAL.cinnabar, PAL.ochre],
];

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function star(cx: number, cy: number, R: number, r: number, n: number, rot = -90) {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    const rr = i % 2 ? r : R;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(" ");
}
const half = (cx: number, cy: number, r: number, up = true) =>
  `M${cx - r} ${cy}A${r} ${r} 0 0 ${up ? 1 : 0} ${cx + r} ${cy}Z`;
const arch = (x: number, y: number, w: number, h: number) =>
  `M${x} ${y + h}V${y + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2}V${y + h}Z`;

/** Deterministic abstract cover; same slug+rubric always gives the same picture. */
export function Cover({ seed, rubric = "", className = "", wide = false }: { seed: string; rubric?: string; className?: string; wide?: boolean }) {
  const h = hash(rubric + "/" + seed);
  const hr = hash(rubric || seed);
  const bi = hr % BG.length;
  const bg = BG[bi];
  const fg = FG[bi];
  const c = (i: number) => fg[(h >> (i * 3)) % fg.length];
  const c1 = c(1), c2 = fg[((h >> 4) + 1) % fg.length] === c1 ? fg[((h >> 4) + 2) % fg.length] : fg[((h >> 4) + 1) % fg.length];
  const t = (h >> 8) % 7;
  const j = (n: number, k: number) => ((h >> k) % n);
  let shapes: ReactNode;
  switch (t) {
    case 0:
      shapes = (<><circle cx={110 + j(60, 11)} cy="150" r="82" fill={c1} /><path d={half(290, 215, 70)} fill={c2} /><circle cx="320" cy="70" r="26" fill={PAL.paper} /></>);
      break;
    case 1:
      shapes = (<><path d={arch(70 + j(40, 5), 60, 130, 240)} fill={c1} /><circle cx="290" cy={110 + j(60, 9)} r="52" fill={c2} /><path d={half(330, 300, 50)} fill={PAL.paper} /></>);
      break;
    case 2:
      shapes = (<><polygon points={star(200, 150, 110, 52, 8 + (j(3, 6) * 2))} fill={c1} /><circle cx="200" cy="150" r="34" fill={c2} /></>);
      break;
    case 3:
      shapes = (<>{[0, 1, 2].map((i) => (<path key={i} d={half(80 + i * 120, 200, 52, i % 2 === 0)} fill={[c1, c2, PAL.paper][(i + j(3, 4)) % 3]} />))}<circle cx={80 + j(3, 7) * 120} cy="90" r="34" fill={c1} /></>);
      break;
    case 4:
      shapes = (<><circle cx="200" cy="150" r="112" fill={c1} /><circle cx="200" cy="150" r="74" fill={bg} /><circle cx="200" cy="150" r="38" fill={c2} /></>);
      break;
    case 5:
      shapes = (<>{[0, 1, 2, 3].map((i) => (<path key={i} d={arch(34 + i * 90, 70 + ((i + j(4, 3)) % 3) * 22, 72, 240)} fill={[c1, c2, PAL.paper, c1][(i + j(3, 5)) % 4]} />))}</>);
      break;
    default:
      shapes = (<><rect x="0" y="190" width="400" height="110" fill={c1} /><circle cx={100 + j(200, 10)} cy="190" r="90" fill={c2} /><polygon points={star(310, 70, 40, 18, 6)} fill={PAL.paper} /></>);
  }
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio={wide ? "xMidYMid slice" : "xMidYMid meet"} className={className} role="img" aria-hidden>
      <rect width="400" height="300" fill={bg} />
      {shapes}
    </svg>
  );
}

/** Hairline-free layout wrapper. */
export function Wrap({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1320px] px-4 sm:px-6 ${className}`}>{children}</div>;
}

export const crumb = "text-[15px] text-ink-2 hover:text-ink underline-offset-4 hover:underline decoration-2";
