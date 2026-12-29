import Glyph from "./Glyph";
import { EL_BG, EL_OF } from "./elements";
import type { SignSlug } from "./data";

/** Flat tile in the sign's element colour with its glyph. `size` is a Tailwind size class pair. */
export default function SignTile({ slug, className = "size-14", glyph = "size-2/3", round = "rounded-2xl" }: { slug: SignSlug; className?: string; glyph?: string; round?: string }) {
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center ${round} ${EL_BG[EL_OF[slug]]} ${className}`}>
      <Glyph slug={slug} className={glyph} stroke={1.6} />
    </span>
  );
}
