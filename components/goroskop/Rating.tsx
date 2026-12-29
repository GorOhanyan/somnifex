/** Flat segmented bar. Colour comes from `currentColor`; empty segments are the same colour at low alpha. */
export default function Rating({ value, label, max = 5, className = "", seg = "h-2 w-5" }: { value: number; label: string; max?: number; className?: string; seg?: string }) {
  return (
    <span className={`inline-flex items-center gap-[3px] ${className}`} role="img" aria-label={`${label}: ${value} из ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={`${seg} rounded-full bg-current ${i < value ? "" : "opacity-20"}`} />
      ))}
    </span>
  );
}
