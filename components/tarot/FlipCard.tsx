"use client";
import { CardBack, CardFace } from "./CardFace";

/** Face-down until `open`; flips over with a short 3D turn. `delay` staggers a row of cards. */
export default function FlipCard({
  slug, name, reversed, open, delay = 0,
}: { slug: string | null; name: string; reversed: boolean; open: boolean; delay?: number }) {
  return (
    <div className="[perspective:900px]">
      <div
        className="relative transition-transform duration-[600ms] ease-out [transform-style:preserve-3d] motion-reduce:transition-none"
        style={{ transform: open ? "rotateY(180deg)" : "none", transitionDelay: `${delay}ms` }}
      >
        <div className="[backface-visibility:hidden]">
          <CardBack />
        </div>
        <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]">
          {slug && <CardFace slug={slug} name={name} reversed={reversed} />}
        </div>
      </div>
    </div>
  );
}
