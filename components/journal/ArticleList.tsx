import Link from "next/link";
import { fmtDate, rubric, type Article } from "./data";
import { Cover } from "./art";

export default function ArticleList({ items, showRubric = false, cols = 3 }: { items: Article[]; showRubric?: boolean; cols?: 3 | 4 }) {
  return (
    <ul className={`grid gap-x-6 gap-y-10 sm:grid-cols-2 ${cols === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
      {items.map((a) => (
        <li key={a.rubric + a.slug}>
          <Link href={`/zhurnal/${a.rubric}/${a.slug}/`} className="group block">
            <Cover seed={a.slug} rubric={a.rubric} className="aspect-[4/3] w-full" />
            <span className="mt-4 block text-sm text-ink-2">
              {showRubric ? rubric(a.rubric)?.title ?? "" : ""}
              {showRubric && a.date ? " · " : ""}
              {fmtDate(a.date)}
            </span>
            <span className="mt-1.5 block text-[19px] leading-[1.3] font-semibold text-ink group-hover:underline decoration-2 underline-offset-4">{a.title}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
