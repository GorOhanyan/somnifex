"use client";
import { useEffect, useState } from "react";
import { api, plural } from "./api";

interface Summary {
  avg: number;
  count: number;
  mine: number | null;
}

const STAR = "50,4 61,38 96,38 67,59 78,94 50,73 22,94 33,59 4,38 39,38";

/** Five flat stars with the average and the number of votes. No login: one vote per device, can be changed. */
export default function Rating({ target, className = "" }: { target: string; className?: string }) {
  const [s, setS] = useState<Summary | null>(null);
  const [off, setOff] = useState(false);
  const [hover, setHover] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let live = true;
    api<Summary>(`/rating?target=${encodeURIComponent(target)}`)
      .then((r) => live && setS(r))
      .catch(() => live && setOff(true));
    return () => {
      live = false;
    };
  }, [target]);

  async function vote(stars: number) {
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      setS(await api<Summary>("/rating", { body: { target, stars } }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Не удалось отправить оценку");
    } finally {
      setBusy(false);
    }
  }

  if (off) return null;
  const shown = hover || s?.mine || Math.round(s?.avg ?? 0);
  return (
    <div className={className}>
      <div className="flex items-center gap-4">
        <span className="font-display text-[56px] leading-none font-medium" aria-hidden>
          {s && s.count > 0 ? s.avg.toFixed(1).replace(".", ",") : "—"}
        </span>
        <div>
          <div className="flex" role="group" aria-label="Оценка от 1 до 5" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                disabled={busy || !s}
                onClick={() => vote(n)}
                onMouseEnter={() => setHover(n)}
                onFocus={() => setHover(n)}
                onBlur={() => setHover(0)}
                aria-label={`${n} из 5`}
                aria-pressed={s?.mine === n}
                className="flex size-11 items-center justify-center rounded-full"
              >
                <svg viewBox="0 0 100 100" className="size-8" aria-hidden>
                  <polygon points={STAR} fill={n <= shown ? "var(--ochre)" : "none"} stroke="var(--text)" strokeWidth="6" strokeLinejoin="round" />
                </svg>
              </button>
            ))}
          </div>
          <p className="px-1 text-[15px] text-ink-2" aria-live="polite">
            {!s ? "" : s.count === 0 ? "Оценок пока нет. Будьте первым" : `${s.count} ${plural(s.count, ["оценка", "оценки", "оценок"])}`}
            {s?.mine ? ` · ваша ${s.mine}` : ""}
          </p>
        </div>
      </div>
      {err && <p className="mt-2 text-[15px] text-candle">{err}</p>}
    </div>
  );
}
