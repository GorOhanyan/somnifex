"use client";
// Custom form controls of the «Миниатюра» theme: Select, DatePicker, TimeField.
// They replace native <select>, <input type="date">, <input type="time">.
// On phones (< 640px) the popover opens as a bottom sheet.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Calendar, Clock, Check, X } from "lucide-react";

const field =
  "flex h-13 w-full items-center gap-3 rounded-2xl border-2 border-ink bg-card px-4 text-left text-[16px] text-ink outline-none transition-shadow duration-150 focus-visible:shadow-[0_0_0_4px_var(--ochre)]";

/* ───────── popover / bottom sheet ───────── */
function useOutside(ref: React.RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [ref, open, close]);
}

function Pop({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <>
      {/* phone: dimmed backdrop + bottom sheet */}
      <div className="fixed inset-0 z-[60] bg-ink/40 sm:hidden" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-label={title}
        className={`rise fixed inset-x-0 bottom-0 z-[61] max-h-[80vh] overflow-auto rounded-t-3xl border-t-2 border-ink bg-card p-4 pb-[calc(16px+env(safe-area-inset-bottom))]
          sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-[calc(100%+8px)] sm:max-h-[360px] sm:rounded-3xl sm:border-2 sm:p-3 ${wide ? "sm:w-[340px]" : "sm:w-full sm:min-w-[240px]"}`}
      >
        <div className="mb-3 flex items-center justify-between sm:hidden">
          <span className="font-display text-[18px] font-medium">{title}</span>
          <button type="button" onClick={onClose} aria-label="Закрыть" className="flex size-11 items-center justify-center rounded-full hover:bg-raised">
            <X className="size-5" strokeWidth={2} />
          </button>
        </div>
        {children}
      </div>
    </>
  );
}

/* ───────── Select ───────── */
export type Option = { value: string; label: string; hint?: string };

export function Select({
  value, onChange, options, placeholder = "Выберите", label, name, className = "",
}: { value: string; onChange: (v: string) => void; options: Option[]; placeholder?: string; label?: string; name?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  useOutside(box, open, () => setOpen(false));
  const cur = options.find((o) => o.value === value);

  useEffect(() => {
    if (open) setHi(Math.max(0, options.findIndex((o) => o.value === value)));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const onKey = (e: React.KeyboardEvent) => {
    if (!open && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) { e.preventDefault(); setOpen(true); return; }
    if (!open) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(options.length - 1, h + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
    if (e.key === "Enter") { e.preventDefault(); const o = options[hi]; if (o) { onChange(o.value); setOpen(false); } }
  };

  return (
    <div ref={box} className={`relative ${className}`}>
      {label && <span id={`${id}-l`} className="mb-2 block text-[14px] font-medium text-ink">{label}</span>}
      {name && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={label ? `${id}-l` : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onKey}
        className={field}
      >
        <span className={`flex-1 truncate ${cur ? "" : "text-ink-3"}`}>{cur?.label ?? placeholder}</span>
        <ChevronDown className={`size-5 flex-none transition-transform duration-150 ${open ? "rotate-180" : ""}`} strokeWidth={2} />
      </button>
      <Pop open={open} onClose={() => setOpen(false)} title={label ?? placeholder}>
        <ul role="listbox" className="flex flex-col gap-1">
          {options.map((o, i) => {
            const on = o.value === value;
            return (
              <li key={o.value} role="option" aria-selected={on}>
                <button
                  type="button"
                  onMouseEnter={() => setHi(i)}
                  onClick={() => { onChange(o.value); setOpen(false); }}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 text-left text-[16px] transition-colors duration-100 ${
                    on ? "bg-ink text-bg" : i === hi ? "bg-raised" : ""
                  }`}
                >
                  <span className="flex-1">{o.label}</span>
                  {o.hint && <span className={`text-[14px] ${on ? "text-bg/70" : "text-ink-3"}`}>{o.hint}</span>}
                  {on && <Check className="size-4" strokeWidth={2.5} />}
                </button>
              </li>
            );
          })}
        </ul>
      </Pop>
    </div>
  );
}

/* ───────── DatePicker ───────── */
const MONTHS = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
const MONTHS_GEN = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const WD = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

export function formatDateRu(v: string) {
  const [y, m, d] = v.split("-").map(Number);
  return y && m && d ? `${d} ${MONTHS_GEN[m - 1]} ${y}` : "";
}

/** value / onChange use "YYYY-MM-DD" (same as native date input). */
export function DatePicker({
  value, onChange, label, placeholder = "Выберите дату", min = "1900-01-01", max = "2100-12-31", name, className = "",
}: { value: string; onChange: (v: string) => void; label?: string; placeholder?: string; min?: string; max?: string; name?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"days" | "years">("days");
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  useOutside(box, open, () => setOpen(false));

  const today = new Date();
  const init = value ? value.split("-").map(Number) : [today.getFullYear(), today.getMonth() + 1, today.getDate()];
  const [vy, setVy] = useState(init[0]);
  const [vm, setVm] = useState(init[1] - 1);
  useEffect(() => {
    if (open && value) { const [y, m] = value.split("-").map(Number); setVy(y); setVm(m - 1); }
    if (open) setMode("days");
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const minY = Number(min.slice(0, 4)), maxY = Number(max.slice(0, 4));
  const days = useMemo(() => {
    const first = (new Date(vy, vm, 1).getDay() + 6) % 7;
    const n = new Date(vy, vm + 1, 0).getDate();
    return [...Array(first).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)] as (number | null)[];
  }, [vy, vm]);
  const shift = (k: number) => {
    let m = vm + k, y = vy;
    if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; }
    if (y >= minY && y <= maxY) { setVm(m); setVy(y); }
  };
  const todayIso = iso(today.getFullYear(), today.getMonth(), today.getDate());
  const years = useMemo(() => Array.from({ length: maxY - minY + 1 }, (_, i) => maxY - i), [minY, maxY]);
  const yearList = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (mode === "years") yearList.current?.querySelector("[data-on]")?.scrollIntoView({ block: "center" });
  }, [mode]);

  return (
    <div ref={box} className={`relative ${className}`}>
      {label && <span id={`${id}-l`} className="mb-2 block text-[14px] font-medium text-ink">{label}</span>}
      {name && <input type="hidden" name={name} value={value} />}
      <button type="button" aria-haspopup="dialog" aria-expanded={open} aria-labelledby={label ? `${id}-l` : undefined} onClick={() => setOpen((o) => !o)} className={field}>
        <Calendar className="size-5 flex-none text-ink-2" strokeWidth={2} />
        <span className={`flex-1 ${value ? "" : "text-ink-3"}`}>{value ? formatDateRu(value) : placeholder}</span>
      </button>
      <Pop open={open} onClose={() => setOpen(false)} title={label ?? "Дата"} wide>
        <div className="mb-2 flex items-center gap-1">
          <button type="button" onClick={() => shift(-1)} aria-label="Предыдущий месяц" className="flex size-11 items-center justify-center rounded-full hover:bg-raised">
            <ChevronLeft className="size-5" strokeWidth={2} />
          </button>
          <button type="button" onClick={() => setMode(mode === "days" ? "years" : "days")} className="flex h-11 flex-1 items-center justify-center gap-1 rounded-full font-display text-[16px] font-medium hover:bg-raised">
            {MONTHS[vm]} {vy}
            <ChevronDown className={`size-4 transition-transform ${mode === "years" ? "rotate-180" : ""}`} strokeWidth={2} />
          </button>
          <button type="button" onClick={() => shift(1)} aria-label="Следующий месяц" className="flex size-11 items-center justify-center rounded-full hover:bg-raised">
            <ChevronRight className="size-5" strokeWidth={2} />
          </button>
        </div>
        {mode === "years" ? (
          <div ref={yearList} className="grid max-h-[264px] grid-cols-4 gap-1 overflow-auto">
            {years.map((y) => (
              <button key={y} type="button" data-on={y === vy ? "" : undefined} onClick={() => { setVy(y); setMode("days"); }}
                className={`h-11 rounded-full text-[15px] font-medium ${y === vy ? "bg-ink text-bg" : "hover:bg-raised"}`}>
                {y}
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-7 text-center text-[13px] font-medium text-ink-3">
              {WD.map((w) => <span key={w} className="py-1">{w}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-y-1">
              {days.map((d, i) => {
                if (!d) return <span key={`e${i}`} />;
                const v = iso(vy, vm, d);
                const on = v === value, isT = v === todayIso, off = v < min || v > max;
                return (
                  <button key={v} type="button" disabled={off} onClick={() => { onChange(v); setOpen(false); }}
                    className={`mx-auto flex size-11 items-center justify-center rounded-full text-[15px] tabular-nums transition-colors duration-100 disabled:opacity-30 ${
                      on ? "bg-candle font-semibold text-on-accent" : isT ? "border-2 border-ink font-semibold" : "hover:bg-raised"
                    }`}>
                    {d}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex justify-between border-t border-line pt-2">
              <button type="button" onClick={() => { onChange(todayIso); setOpen(false); }} className="h-10 rounded-full px-3 text-[14px] font-medium text-candle hover:bg-raised">Сегодня</button>
              {value && <button type="button" onClick={() => { onChange(""); setOpen(false); }} className="h-10 rounded-full px-3 text-[14px] font-medium text-ink-2 hover:bg-raised">Очистить</button>}
            </div>
          </>
        )}
      </Pop>
    </div>
  );
}

/* ───────── TimeField ───────── */
/** value / onChange use "HH:MM". */
export function TimeField({
  value, onChange, label, placeholder = "Выберите время", step = 5, disabled, name, className = "",
}: { value: string; onChange: (v: string) => void; label?: string; placeholder?: string; step?: number; disabled?: boolean; name?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  useOutside(box, open, () => setOpen(false));
  const [h, m] = value ? value.split(":").map(Number) : [NaN, NaN];
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const mins = Array.from({ length: 60 / step }, (_, i) => i * step);
  const hRef = useRef<HTMLDivElement>(null), mRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    hRef.current?.querySelector("[data-on]")?.scrollIntoView({ block: "center" });
    mRef.current?.querySelector("[data-on]")?.scrollIntoView({ block: "center" });
  }, [open]);
  const set = (hh: number, mm: number) => onChange(`${pad(hh)}:${pad(mm)}`);
  const col = "flex max-h-[240px] flex-1 flex-col gap-1 overflow-auto px-1";
  const cell = (on: boolean) => `h-11 flex-none rounded-full text-[16px] tabular-nums ${on ? "bg-ink text-bg font-semibold" : "hover:bg-raised"}`;

  return (
    <div ref={box} className={`relative ${className}`}>
      {label && <span id={`${id}-l`} className="mb-2 block text-[14px] font-medium text-ink">{label}</span>}
      {name && <input type="hidden" name={name} value={value} />}
      <button type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} aria-labelledby={label ? `${id}-l` : undefined}
        onClick={() => setOpen((o) => !o)} className={`${field} disabled:opacity-40`}>
        <Clock className="size-5 flex-none text-ink-2" strokeWidth={2} />
        <span className={`flex-1 tabular-nums ${value ? "" : "text-ink-3"}`}>{value || placeholder}</span>
      </button>
      <Pop open={open} onClose={() => setOpen(false)} title={label ?? "Время"}>
        <div className="flex gap-2">
          <div ref={hRef} className={col} aria-label="Часы">
            {hours.map((x) => (
              <button key={x} type="button" data-on={x === h ? "" : undefined} onClick={() => set(x, Number.isNaN(m) ? 0 : m)} className={cell(x === h)}>{pad(x)}</button>
            ))}
          </div>
          <div ref={mRef} className={col} aria-label="Минуты">
            {mins.map((x) => (
              <button key={x} type="button" data-on={x === m ? "" : undefined} onClick={() => { set(Number.isNaN(h) ? 12 : h, x); setOpen(false); }} className={cell(x === m)}>{pad(x)}</button>
            ))}
          </div>
        </div>
        <p className="mt-2 text-center text-[13px] text-ink-3">Сначала час, потом минуты</p>
      </Pop>
    </div>
  );
}
