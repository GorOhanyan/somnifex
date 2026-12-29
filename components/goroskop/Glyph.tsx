import type { SignSlug } from "./data";

const D: Record<SignSlug, string[]> = {
  oven: ["M12 20V9", "M12 9C12 5 9.5 3.5 7.5 3.5C5 3.5 3.5 5.5 3.5 7.5", "M12 9C12 5 14.5 3.5 16.5 3.5C19 3.5 20.5 5.5 20.5 7.5"],
  telec: ["M5 4c0 4 3 6 7 6s7-2 7-6"],
  bliznecy: ["M6 4c3 1.5 9 1.5 12 0", "M6 20c3-1.5 9-1.5 12 0", "M9 5.5v13", "M15 5.5v13"],
  rak: ["M4.8 9C5.5 5.5 9 4 12 4s6.5 1 8 3.5", "M19.2 15c-.7 3.5-4.2 5-7.2 5s-6.5-1-8-3.5"],
  lev: ["M11 15V8.5a4.5 4.5 0 0 1 9 0c0 5-3 6-3 10 0 1.5 1 2 2.5 2"],
  deva: ["M3 5v13", "M3 8c0-4 5-4 5 0v10", "M8 8c0-4 5-4 5 0v10", "M13 8c0-4 5-4 5 0v8c0 3-2 4-4 4", "M14 14.5c3-.5 6 0 6 2.5 0 3-4 3.5-6 1.5"],
  vesy: ["M4 19h16", "M4 15h4.5", "M15.5 15H20", "M8.5 15a4 4 0 1 1 7 0"],
  skorpion: ["M3 5v13", "M3 8c0-4 5-4 5 0v10", "M8 8c0-4 5-4 5 0v10", "M13 8c0-4 5-4 5 0v9.5c0 1.8 1 2.5 3 2.5", "M18.5 17.5L21 20l-2.5 2.5"],
  strelec: ["M5 19L19 5", "M10 5h9v9", "M7 12l5 5"],
  kozerog: ["M3 5c2 0 3 2 3 5v7", "M6 10c0-3 2-5 4-5s3 2 3 5v6c0 3 1 4 3 4", "M13 17.5c0-2 1.5-3.5 3.5-3.5s3.5 1.5 3.5 3.5"],
  vodolei: ["M3 9l3-2 3 2 3-2 3 2 3-2 3 2", "M3 16l3-2 3 2 3-2 3 2 3-2 3 2"],
  ryby: ["M6 3c4 3 4 15 0 18", "M18 3c-4 3-4 15 0 18", "M5 12h14"],
};

export default function Glyph({ slug, className = "size-6", stroke = 1.75 }: { slug: SignSlug; className?: string; stroke?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {slug === "telec" && <circle cx="12" cy="15.5" r="5" />}
      {slug === "rak" && (
        <>
          <circle cx="7" cy="9" r="2.2" />
          <circle cx="17" cy="15" r="2.2" />
        </>
      )}
      {slug === "lev" && <circle cx="8" cy="15" r="3" />}
      {D[slug].map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}
