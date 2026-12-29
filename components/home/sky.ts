/** Low-precision Sun and Moon ecliptic longitudes (well under 1° for both). Enough for a sketch. */
const rad = Math.PI / 180;
export const norm360 = (x: number) => ((x % 360) + 360) % 360;

export function skyAt(ms: number) {
  const n = ms / 864e5 - 10957.5; // days from J2000.0
  const g = (357.528 + 0.9856003 * n) * rad;
  const sun = norm360(280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
  const T = n / 36525;
  const sn = (a: number, b: number) => Math.sin((a + b * T) * rad);
  const moon = norm360(
    218.32 + 481267.881 * T + 6.29 * sn(135.0, 477198.87) - 1.27 * sn(259.3, -413335.36) + 0.66 * sn(235.7, 890534.22) +
      0.21 * sn(269.9, 954397.74) - 0.19 * sn(357.5, 35999.05) - 0.11 * sn(186.5, 966404.03),
  );
  return { sun, moon };
}

export type El = "fire" | "earth" | "air" | "water";
export const ELS: El[] = ["fire", "earth", "air", "water"];
export const EL_FILL: Record<El, string> = { fire: "var(--candle)", earth: "var(--ochre)", air: "var(--text)", water: "var(--lapis)" };
export const EL_TEXT: Record<El, string> = { fire: "var(--bg)", earth: "var(--text)", air: "var(--bg)", water: "var(--bg)" };

export const SIGN_NAMES = ["Овен", "Телец", "Близнецы", "Рак", "Лев", "Дева", "Весы", "Скорпион", "Стрелец", "Козерог", "Водолей", "Рыбы"];
export const SIGN_GEN = ["Овна", "Тельца", "Близнецов", "Рака", "Льва", "Девы", "Весов", "Скорпиона", "Стрельца", "Козерога", "Водолея", "Рыб"];
export const SIGN_PREP = ["Овне", "Тельце", "Близнецах", "Раке", "Льве", "Деве", "Весах", "Скорпионе", "Стрельце", "Козероге", "Водолее", "Рыбах"];

/** Ecliptic longitude → point on a wheel: 0° Aries on the left, counter-clockwise, as in a chart. */
export const polar = (lon: number, r: number): [number, number] => [
  Math.round(-r * Math.cos(lon * rad) * 100) / 100,
  Math.round(r * Math.sin(lon * rad) * 100) / 100,
];
export const P = (lon: number, r: number) => polar(lon, r).join(" ");

/** Annular sector between longitudes a0..a1 and radii r..R. */
export const sector = (a0: number, a1: number, R: number, r: number) =>
  `M${P(a0, R)}A${R} ${R} 0 0 0 ${P(a1, R)}L${P(a1, r)}A${r} ${r} 0 0 1 ${P(a0, r)}Z`;

/** Lit part of a moon disc of radius R centred at 0,0. `lit` 0..1; waning is mirrored. */
export function phasePath(lit: number, R: number) {
  const k = Math.min(0.999, Math.max(0.001, lit));
  const rx = Math.round(Math.abs(1 - 2 * k) * R * 100) / 100;
  return `M0 ${-R}A${R} ${R} 0 0 1 0 ${R}A${rx} ${R} 0 0 ${k < 0.5 ? 0 : 1} 0 ${-R}Z`;
}

export function MoonGlyphProps(lit: number, waxing: boolean, R: number) {
  return { d: phasePath(lit, R), transform: waxing ? undefined : "scale(-1 1)" };
}
