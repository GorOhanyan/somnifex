"use client";
import { ImageUp, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { btnGhost, btnPrimary } from "./api";
import { card } from "./AdminAuth";

export interface AdminDeck {
  slug: string;
  name: string;
  family: "tarot" | "runes" | "oracle";
  cards: { slug: string; name: string; image: string | null }[];
}

const FAMILY = { tarot: "Таро", runes: "Руны", oracle: "Оракулы" } as const;
const uploaded = (img: string | null) => !!img && img.startsWith("/api/deck-images/");

/** Downscale to at most 1000 px high and re-encode as JPEG, so every scan is light and uniform. */
async function toJpeg(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1000 / bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("encode"))), "image/jpeg", 0.86));
}

async function send(deck: string, cardSlug: string, file: File) {
  const r = await fetch(`/api/community/admin/decks/${deck}/${cardSlug}`, {
    method: "POST",
    headers: { "Content-Type": "image/jpeg" },
    body: await toJpeg(file),
    credentials: "same-origin",
  });
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { message?: string }).message ?? "Не удалось загрузить");
}

const base = (name: string) => name.replace(/\.[^.]+$/, "").toLowerCase();
const natural = new Intl.Collator("ru", { numeric: true, sensitivity: "base" });

/** Files named like a card slug go to that card; the rest fill the remaining cards in deck order. */
function mapFiles(files: File[], cards: AdminDeck["cards"]) {
  const sorted = [...files].sort((a, b) => natural.compare(a.name, b.name));
  const bySlug = new Map(cards.map((c) => [c.slug, c]));
  const plan = new Map<string, File>();
  const rest: File[] = [];
  for (const f of sorted) {
    const c = bySlug.get(base(f.name));
    if (c && !plan.has(c.slug)) plan.set(c.slug, f);
    else rest.push(f);
  }
  for (const c of cards) {
    if (!rest.length) break;
    if (!plan.has(c.slug)) plan.set(c.slug, rest.shift()!);
  }
  return { plan, extra: rest.length };
}

function Thumb({ src, name }: { src: string | null; name: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name} loading="lazy" className="aspect-[346/600] w-full rounded-lg bg-bg object-contain" />
  ) : (
    <div className="grid aspect-[346/600] w-full place-items-center rounded-lg border border-dashed border-ink/25 bg-bg px-1 text-center text-[11px] leading-tight text-ink-3">
      без фото
    </div>
  );
}

export default function AdminDecks({ decks }: { decks: AdminDeck[] }) {
  const router = useRouter();
  const [sel, setSel] = useState(decks.find((d) => !d.cards.some((c) => c.image))?.slug ?? decks[0]?.slug);
  const [local, setLocal] = useState<Record<string, string | null>>({});
  const [pending, setPending] = useState<{ plan: Map<string, File>; extra: number; urls: Map<string, string> } | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const many = useRef<HTMLInputElement>(null);
  const one = useRef<HTMLInputElement>(null);
  const target = useRef("");

  const deck = decks.find((d) => d.slug === sel);
  const img = (c: { slug: string; image: string | null }) => (`${sel}/${c.slug}` in local ? local[`${sel}/${c.slug}`] : c.image);
  const count = (d: AdminDeck) => d.cards.filter((c) => (`${d.slug}/${c.slug}` in local ? local[`${d.slug}/${c.slug}`] : c.image)).length;
  const groups = useMemo(() => (["tarot", "runes", "oracle"] as const).map((f) => [f, decks.filter((d) => d.family === f)] as const), [decks]);

  function pick(files: FileList | null) {
    if (!deck || !files?.length) return;
    const { plan, extra } = mapFiles([...files].filter((f) => f.type.startsWith("image/")), deck.cards);
    setPending({ plan, extra, urls: new Map([...plan].map(([k, f]) => [k, URL.createObjectURL(f)])) });
  }

  function clearPending() {
    pending?.urls.forEach((u) => URL.revokeObjectURL(u));
    setPending(null);
  }

  async function uploadAll() {
    if (!deck || !pending) return;
    let done = 0;
    setMsg("");
    try {
      for (const [slug, file] of pending.plan) {
        setBusy(`Загружаю ${++done} из ${pending.plan.size}`);
        await send(deck.slug, slug, file);
        setLocal((l) => ({ ...l, [`${deck.slug}/${slug}`]: `/api/deck-images/${deck.slug}/${slug}.jpg?v=${Date.now()}` }));
      }
      clearPending();
      router.refresh();
      setMsg(`Загружено: ${done}. На страницах колоды фото появятся в течение минуты`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Не удалось загрузить");
    } finally {
      setBusy("");
    }
  }

  async function replaceOne(files: FileList | null) {
    const slug = target.current;
    if (!deck || !files?.[0] || !slug) return;
    setBusy("Загружаю");
    try {
      await send(deck.slug, slug, files[0]);
      setLocal((l) => ({ ...l, [`${deck.slug}/${slug}`]: `/api/deck-images/${deck.slug}/${slug}.jpg?v=${Date.now()}` }));
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Не удалось загрузить");
    } finally {
      setBusy("");
    }
  }

  async function removeOne(slug: string) {
    if (!deck || !confirm("Удалить загруженное фото этой карты?")) return;
    const r = await fetch(`/api/community/admin/decks/${deck.slug}/${slug}`, { method: "DELETE", credentials: "same-origin" });
    if (r.ok) {
      setLocal((l) => ({ ...l, [`${deck.slug}/${slug}`]: null }));
      router.refresh();
    } else setMsg("Не удалось удалить");
  }

  if (!deck) return <p className="text-ink-2">Колоды не найдены.</p>;

  return (
    <div className="grid gap-4 [&>*]:min-w-0">
      <div className={card}>
        <div className="grid gap-4">
          {groups.map(([f, list]) => (
            <div key={f}>
              <div className="mb-2 text-[13px] text-ink-3">{FAMILY[f]}</div>
              <div className="flex flex-wrap gap-1.5">
                {list.map((d) => {
                  const n = count(d);
                  return (
                    <button
                      key={d.slug}
                      type="button"
                      onClick={() => {
                        clearPending();
                        setMsg("");
                        setSel(d.slug);
                      }}
                      className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-[14px] transition-colors duration-150 ${d.slug === sel ? "bg-ink text-bg" : "bg-bg text-ink hover:bg-ink/10"}`}
                    >
                      {d.name.replace(/^Таро /, "")}
                      <span className={`text-[12px] tabular-nums ${d.slug === sel ? "text-bg/70" : n === d.cards.length ? "text-[#3f8a4f]" : "text-ink-3"}`}>
                        {n}/{d.cards.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[17px] font-medium">{deck.name}</h3>
            <p className="mt-1 text-[14px] text-ink-2 tabular-nums">
              С фото {count(deck)} из {deck.cards.length}
            </p>
          </div>
          {!pending && (
            <button type="button" className={`${btnPrimary} !min-h-10 !px-5 !text-[15px]`} disabled={!!busy} onClick={() => many.current?.click()}>
              <ImageUp className="size-[18px]" strokeWidth={1.75} />
              Загрузить сканы
            </button>
          )}
        </div>
        <p className="mt-3 max-w-[70ch] text-[14px] leading-[1.5] text-ink-3">
          Выберите сразу все файлы колоды. Файл с именем карты (например, <code>{deck.cards[0]?.slug}.jpg</code>) встанет на свою карту, остальные разложатся по порядку имён файлов в порядке карт ниже. Перед загрузкой покажу, что куда встанет. Фото уменьшаются до 1000 px по высоте.
        </p>
        {msg && <p className="mt-3 text-[15px] text-ink">{msg}</p>}
        {busy && <p className="mt-3 text-[15px] text-ink-2">{busy}…</p>}
        <input ref={many} type="file" accept="image/*" multiple hidden onChange={(e) => (pick(e.target.files), (e.target.value = ""))} />
        <input ref={one} type="file" accept="image/*" hidden onChange={(e) => (void replaceOne(e.target.files), (e.target.value = ""))} />

        {pending && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-ochre/30 px-4 py-3">
            <span className="text-[15px]">
              Встанет {pending.plan.size} из {deck.cards.length}
              {pending.extra ? `, лишних файлов: ${pending.extra}` : ""}. Проверьте превью ниже
            </span>
            <span className="flex gap-2">
              <button type="button" className={`${btnPrimary} !min-h-9 !px-4 !text-[14px]`} disabled={!!busy} onClick={() => void uploadAll()}>
                Загрузить {pending.plan.size}
              </button>
              <button type="button" className={`${btnGhost} !min-h-9 !px-4 !text-[14px]`} disabled={!!busy} onClick={clearPending}>
                Отменить
              </button>
            </span>
          </div>
        )}

        <ul className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-5 md:grid-cols-6 xl:grid-cols-8">
          {deck.cards.map((c) => {
            const preview = pending?.plan.has(c.slug) ? pending.urls.get(c.slug) : undefined;
            const cur = img(c);
            return (
              <li key={c.slug} className="group relative">
                <button
                  type="button"
                  title="Заменить фото"
                  className={`block w-full rounded-lg ${preview ? "ring-2 ring-lapis ring-offset-2 ring-offset-raised" : ""}`}
                  disabled={!!busy || !!pending}
                  onClick={() => {
                    target.current = c.slug;
                    one.current?.click();
                  }}
                >
                  <Thumb src={preview ?? cur} name={c.name} />
                </button>
                <div className="mt-1.5 truncate text-[12px] leading-tight text-ink-2" title={c.name}>
                  {c.name}
                </div>
                {!preview && uploaded(cur) && (
                  <button
                    type="button"
                    aria-label={`Удалить фото: ${c.name}`}
                    onClick={() => void removeOne(c.slug)}
                    className="absolute top-1 right-1 grid size-7 place-items-center rounded-full bg-bg/90 text-ink-2 opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus-visible:opacity-100 max-md:opacity-100"
                  >
                    <Trash2 className="size-3.5" strokeWidth={1.75} />
                  </button>
                )}
                {preview && (
                  <button
                    type="button"
                    aria-label={`Не загружать: ${c.name}`}
                    onClick={() => {
                      const plan = new Map(pending!.plan);
                      plan.delete(c.slug);
                      setPending({ ...pending!, plan });
                    }}
                    className="absolute top-1 right-1 grid size-7 place-items-center rounded-full bg-bg/90 text-ink-2 shadow-sm"
                  >
                    <X className="size-3.5" strokeWidth={1.75} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
