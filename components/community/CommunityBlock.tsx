"use client";
import Comments from "./Comments";
import Rating from "./Rating";
import { useMe } from "./api";

/** Rating plus discussion. Put it under any tool, article or dream entry; it hides itself when the API is unavailable. */
export default function CommunityBlock({ target, title = "Оценка и обсуждение" }: { target: string; title?: string }) {
  const { status } = useMe();
  if (status === "off") return null;
  return (
    <section aria-labelledby={`cb-${target}`} className="mt-16 bg-raised">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-4 pt-12 pb-16 sm:px-6 md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] md:gap-14 md:py-16">
        <div>
          <h2 id={`cb-${target}`} className="font-display text-[clamp(26px,3vw,40px)] leading-[1.12] font-medium">
            {title}
          </h2>
          <p className="mt-3 max-w-[34ch] text-[16px] leading-[1.5] text-ink-2">Оценить можно сразу, без входа. Комментарии читают другие читатели и редакция.</p>
          <Rating target={target} className="mt-8" />
        </div>
        <Comments target={target} />
      </div>
    </section>
  );
}
