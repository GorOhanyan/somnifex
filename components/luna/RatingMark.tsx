import { RATING_LABEL, type Rating } from "./api";

/** Оценка дня: заполненный круг — благоприятно, контур — нейтрально, перечёркнутый — нет. Всегда с подписью для читалок. */
export function RatingMark({ rating, text = false }: { rating: Rating; text?: boolean }) {
  const shape =
    rating === "good" ? (
      <span className="inline-block size-3.5 rounded-full bg-candle" />
    ) : rating === "neutral" ? (
      <span className="inline-block size-3.5 rounded-full border-2 border-ink" />
    ) : (
      <span className="relative inline-block size-3.5 rounded-full border-2 border-ink-3">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-ink-3" />
      </span>
    );
  return (
    <span className="inline-flex items-center gap-2" title={RATING_LABEL[rating]}>
      {shape}
      {text ? <span className="font-medium">{RATING_LABEL[rating]}</span> : <span className="sr-only">{RATING_LABEL[rating]}</span>}
    </span>
  );
}
