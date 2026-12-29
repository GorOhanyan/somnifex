import Link from "next/link";
import { CardFace, SUIT_STYLE, suitOf } from "./CardFace";

export interface CardLite {
  slug: string;
  name: string;
}

/** Poster mosaic of cards: 4px gaps, every tile in the colour of its suit. */
export function CardGrid({ cards }: { cards: CardLite[] }) {
  return (
    <ul className="grid grid-cols-2 gap-1 min-[480px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7">
      {cards.map((c) => {
        const st = SUIT_STYLE[suitOf(c.slug)];
        return (
          <li key={c.slug}>
            <Link
              href={`/taro/karty/${c.slug}/`}
              className={`group flex h-full flex-col gap-3 p-3 pb-4 transition-colors duration-150 ${st.block} ${st.fg} ${st.hover}`}
            >
              <CardFace slug={c.slug} name={c.name} tone="transparent" className="!p-0" />
              <span className="text-center text-[15px] leading-[1.3] font-medium group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{c.name}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
