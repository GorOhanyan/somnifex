import { ELEMENT_COLOR, SIGN_ELEMENT } from "@/components/ui";
import type { Chart } from "./ChartResult";

const SIGNS = ["oven", "telec", "bliznecy", "rak", "lev", "deva", "vesy", "skorpion", "strelec", "kozerog", "vodoley", "ryby"];
const SIGN_GLYPH = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"];
// text colour on the tinted sector
const ON: Record<string, string> = { fire: "var(--bg)", earth: "var(--text)", air: "var(--bg)", water: "var(--bg)" };
const ASPECT_COLOR: Record<string, string> = {
  oppoziciya: "var(--candle)",
  kvadrat: "var(--candle)",
  trigon: "var(--lapis)",
  sekstil: "var(--lapis)",
  soedinenie: "var(--text)",
};
const C = 300;
const R_OUT = 290;
const R_SIGN = 238;
const R_HOUSE = 196;
const R_PLANET = 166;
const R_ASPECT = 128;
const glyphFont = "'Noto Sans Symbols','Noto Sans Symbols 2','Segoe UI Symbol','Apple Symbols','DejaVu Sans'";

export default function Wheel({ chart }: { chart: Chart }) {
  const asc = chart.asc?.lon ?? 0;
  const pos = (lon: number, r: number) => {
    const a = ((180 + (lon - asc)) * Math.PI) / 180;
    return [C + r * Math.cos(a), C - r * Math.sin(a)] as const;
  };
  const sector = (l1: number, l2: number, r1: number, r2: number) => {
    const [x1, y1] = pos(l1, r2);
    const [x2, y2] = pos(l2, r2);
    const [x3, y3] = pos(l2, r1);
    const [x4, y4] = pos(l1, r1);
    // zodiac runs counter-clockwise on screen: sweep-flag 0 on the outer arc
    return `M${x1} ${y1}A${r2} ${r2} 0 0 0 ${x2} ${y2}L${x3} ${y3}A${r1} ${r1} 0 0 1 ${x4} ${y4}Z`;
  };

  // spread planet glyphs so they do not overlap
  const sorted = chart.planets.map((p) => ({ p, a: p.lon })).sort((x, y) => x.a - y.a);
  for (let it = 0; it < 40; it++) {
    for (let i = 0; i < sorted.length; i++) {
      const j = (i + 1) % sorted.length;
      let d = sorted[j].a - sorted[i].a;
      if (j === 0) d += 360;
      if (d < 9) {
        const push = (9 - d) / 2;
        sorted[i].a -= push;
        sorted[j].a += push;
      }
    }
  }

  return (
    <svg viewBox="0 0 600 600" role="img" aria-label="Колесо натальной карты" className="block h-auto w-full">
      <circle cx={C} cy={C} r={R_OUT} fill="var(--card)" stroke="var(--text)" strokeWidth="3" />
      {SIGNS.map((s, i) => {
        const el = SIGN_ELEMENT[s];
        const [gx, gy] = pos(i * 30 + 15, (R_OUT + R_SIGN) / 2);
        return (
          <g key={s}>
            <path d={sector(i * 30, i * 30 + 30, R_SIGN, R_OUT - 1.5)} fill={ELEMENT_COLOR[el]} stroke="var(--bg)" strokeWidth="2" />
            <text x={gx} y={gy} textAnchor="middle" dominantBaseline="central" fontSize="25" fill={ON[el]} style={{ fontFamily: glyphFont }}>
              {SIGN_GLYPH[i]}&#xFE0E;
            </text>
          </g>
        );
      })}
      <circle cx={C} cy={C} r={R_SIGN} fill="none" stroke="var(--text)" strokeWidth="2.5" />
      <circle cx={C} cy={C} r={R_HOUSE} fill="var(--bg)" stroke="var(--text)" strokeWidth="1.5" />
      <circle cx={C} cy={C} r={R_ASPECT} fill="none" stroke="var(--text)" strokeOpacity="0.25" strokeWidth="1" />

      {chart.houses.map((h, i) => {
        const angle = h.n === 1 || h.n === 4 || h.n === 7 || h.n === 10;
        const [x1, y1] = pos(h.lon, R_SIGN);
        const [x2, y2] = pos(h.lon, angle ? R_ASPECT : R_HOUSE);
        const nxt = chart.houses[(i + 1) % chart.houses.length].lon;
        let mid = h.lon + (((nxt - h.lon + 360) % 360) || 30) / 2;
        const [tx, ty] = pos(mid, (R_SIGN + R_HOUSE) / 2);
        return (
          <g key={h.n}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--text)" strokeWidth={angle ? 2.5 : 1} strokeOpacity={angle ? 1 : 0.5} />
            <text x={tx} y={ty} textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="600" fill="var(--text)" opacity="0.6">
              {h.n}
            </text>
          </g>
        );
      })}

      {chart.aspects.map((a) => {
        const pa = chart.planets.find((p) => p.key === a.a);
        const pb = chart.planets.find((p) => p.key === a.b);
        if (!pa || !pb || a.aspect === "soedinenie") return null;
        const [x1, y1] = pos(pa.lon, R_ASPECT);
        const [x2, y2] = pos(pb.lon, R_ASPECT);
        return <line key={`${a.a}-${a.b}-${a.aspect}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={ASPECT_COLOR[a.aspect] ?? "var(--text)"} strokeWidth="1.6" strokeOpacity="0.8" />;
      })}

      {sorted.map(({ p, a }) => {
        const [tx, ty] = pos(a, R_PLANET);
        const [ax, ay] = pos(p.lon, R_HOUSE);
        const [bx, by] = pos(p.lon, R_HOUSE - 9);
        const [dx, dy] = pos(p.lon, R_ASPECT);
        return (
          <g key={p.key}>
            <line x1={ax} y1={ay} x2={bx} y2={by} stroke="var(--text)" strokeWidth="1.5" />
            <circle cx={dx} cy={dy} r="3" fill="var(--text)" />
            <circle cx={tx} cy={ty} r="15" fill="var(--bg)" stroke="var(--text)" strokeWidth="1.5" />
            <text x={tx} y={ty + 1} textAnchor="middle" dominantBaseline="central" fontSize="19" fill="var(--text)" style={{ fontFamily: glyphFont }}>
              {p.glyph}&#xFE0E;
            </text>
          </g>
        );
      })}

      <circle cx={C} cy={C} r="5" fill="var(--candle)" />
    </svg>
  );
}
