const SYNODIC = 29.530588853;
const NEW_MOON_REF = Date.UTC(2000, 0, 6, 18, 14);

/** phase in [0,1): 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter */
export function moonAt(date: Date) {
  const days = (date.getTime() - NEW_MOON_REF) / 86_400_000;
  const age = ((days % SYNODIC) + SYNODIC) % SYNODIC;
  const phase = age / SYNODIC;
  return {
    phase,
    lunarDay: Math.floor(age) + 1,
    illumination: (1 - Math.cos(2 * Math.PI * phase)) / 2,
    phaseIndex: Math.round(phase * 8) % 8,
  };
}

/** SVG path of the lit part of a disc of radius r centred at (c,c). */
export function litPath(phase: number, c: number, r: number): string {
  const rx = Math.abs(Math.cos(2 * Math.PI * phase)) * r;
  const waxing = phase < 0.5;
  const limbSweep = waxing ? 1 : 0;
  const crescent = phase < 0.25 || phase > 0.75;
  const termSweep = waxing ? (crescent ? 0 : 1) : crescent ? 1 : 0;
  return `M ${c} ${c - r} A ${r} ${r} 0 0 ${limbSweep} ${c} ${c + r} A ${rx} ${r} 0 0 ${termSweep} ${c} ${c - r} Z`;
}
