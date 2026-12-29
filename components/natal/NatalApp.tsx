"use client";
import { Link2, LoaderCircle, Sparkles } from "lucide-react";
import { DatePicker, TimeField, formatDateRu } from "@/components/pickers";
import { btnPrimary, chip, chipOn } from "@/components/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import CityField from "./CityField";
import ChartResult, { type Chart } from "./ChartResult";

type Form = { date: string; time: string; unknown: boolean; city: { id: number; label: string } | null; hs: string };
const EMPTY: Form = { date: "", time: "", unknown: false, city: null, hs: "placidus" };
const KEY = "erazahan.natal.v1";
const SYSTEMS: [string, string][] = [
  ["placidus", "Плацидус"],
  ["koch", "Кох"],
  ["equal", "Равнодомная"],
  ["whole", "Целые знаки"],
];

function toQuery(f: Form) {
  const p = new URLSearchParams();
  p.set("d", f.date);
  if (!f.unknown && f.time) p.set("t", f.time);
  if (f.city) {
    p.set("c", String(f.city.id));
    p.set("cn", f.city.label);
  }
  p.set("h", f.hs);
  return p.toString();
}

function fromQuery(s: string): Form | null {
  const p = new URLSearchParams(s);
  const d = p.get("d");
  const c = p.get("c");
  if (!d || !c || !/^\d+$/.test(c)) return null;
  const t = p.get("t") ?? "";
  const hs = p.get("h") ?? "placidus";
  return {
    date: d,
    time: t,
    unknown: !t,
    city: { id: Number(c), label: p.get("cn") ?? "" },
    hs: SYSTEMS.some((x) => x[0] === hs) ? hs : "placidus",
  };
}

const field = "h-13 w-full rounded-2xl border-2 border-ink bg-card px-4 text-[16px] text-ink outline-none focus:shadow-[0_0_0_4px_var(--ochre)]";
const lab = "mb-2 block text-[15px] font-medium text-ink";

export default function NatalApp() {
  const [f, setF] = useState<Form>(EMPTY);
  const [chart, setChart] = useState<Chart | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  const run = useCallback(async (x: Form, scroll: boolean) => {
    setErr("");
    if (!x.date) return setErr("Укажите дату рождения");
    if (!x.city) return setErr("Выберите город из списка подсказок");
    if (!x.unknown && !x.time) return setErr("Укажите время рождения или отметьте, что оно неизвестно");
    setBusy(true);
    try {
      const r = await fetch("/api/natal/chart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: x.date, time: x.unknown ? null : x.time, city_id: x.city.id, house_system: x.hs }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.message ?? "Не удалось построить карту");
      setChart(j);
      const city = j.input?.place?.name ? { id: x.city.id, label: x.city.label || j.input.place.name } : x.city;
      const nx = { ...x, city };
      window.history.replaceState(null, "", `/natalnaya-karta/?${toQuery(nx)}`);
      try {
        localStorage.setItem(KEY, JSON.stringify(nx));
      } catch {}
      if (scroll) setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Не удалось построить карту");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const q = fromQuery(window.location.search);
    if (q) {
      setF(q);
      run(q, false);
      return;
    }
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) setF({ ...EMPTY, ...JSON.parse(saved) });
    } catch {}
  }, [run]);

  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  return (
    <>
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(f, true);
          }}
          className="rounded-3xl border-2 border-ink bg-card p-5 md:p-8"
        >
          <div className="grid gap-5 md:grid-cols-[1fr_1fr_1.4fr]">
            <DatePicker label="Дата рождения" value={f.date} onChange={(v) => setF({ ...f, date: v })} min="1700-01-01" max="2100-12-31" />
            <div>
              <TimeField label="Время рождения" step={1} value={f.unknown ? "" : f.time} disabled={f.unknown} onChange={(v) => setF({ ...f, time: v })} />
              <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px] text-ink-2">
                <input type="checkbox" checked={f.unknown} onChange={(e) => setF({ ...f, unknown: e.target.checked })} className="size-5 accent-[var(--candle)]" />
                Время неизвестно
              </label>
            </div>
            <div>
              <span className="mb-2 block text-[15px] font-medium text-ink">Место рождения</span>
              <CityField value={f.city} onSelect={(c) => setF((p) => ({ ...p, city: c }))} />
            </div>
          </div>
          <div className="mt-6 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <fieldset>
              <legend className="mb-2 text-[15px] font-medium text-ink">Система домов</legend>
              <div className="flex flex-wrap gap-2">
                {SYSTEMS.map(([k, n]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={f.hs === k}
                    onClick={() => setF({ ...f, hs: k })}
                    className={f.hs === k ? chipOn : chip}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
            <button
              type="submit"
              disabled={busy}
              className={btnPrimary}
            >
              {busy ? <LoaderCircle className="size-[18px] animate-spin" strokeWidth={2} /> : <Sparkles className="size-[18px]" strokeWidth={2} />}
              Построить карту
            </button>
          </div>
          {err && (
            <p role="alert" className="mt-4 text-[15px] font-medium text-candle">
              {err}
            </p>
          )}
        </form>
      </div>

      <div ref={resultRef} className="scroll-mt-20">
        {chart && (
          <>
            <div className="mx-auto mt-12 flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
              <p className="font-display text-[clamp(20px,2.2vw,28px)] font-medium">
                {chart.input.place.name ?? "Заданные координаты"} · {formatDateRu(chart.input.date)}
                {chart.input.time ? `, ${chart.input.time}` : ""}
              </p>
              <button
                type="button"
                onClick={share}
                className={`${chip} shrink-0 gap-2`}
              >
                <Link2 className="size-[18px]" strokeWidth={2} />
                {copied ? "Ссылка скопирована" : "Скопировать ссылку"}
              </button>
            </div>
            <ChartResult chart={chart} />
          </>
        )}
      </div>
    </>
  );
}
