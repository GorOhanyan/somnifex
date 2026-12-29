import { PhaseDisc } from "@/components/ui";

/** Плоский диск фазы в цветах постера. fraction: 0 — новолуние, 0.5 — полнолуние (доля синодического месяца). */
export function MoonPhase({ fraction, size = 240, className = "", light = "var(--ochre)", dark = "var(--text)" }: { fraction: number; size?: number; className?: string; light?: string; dark?: string }) {
  const f = ((fraction % 1) + 1) % 1;
  const lit = (1 - Math.cos(2 * Math.PI * f)) / 2;
  return (
    <span className={`inline-flex max-w-full [&>svg]:h-auto [&>svg]:w-full ${className}`} style={{ width: size }} aria-hidden>
      <PhaseDisc lit={lit} waxing={f < 0.5} size={size} light={light} dark={dark} />
    </span>
  );
}
