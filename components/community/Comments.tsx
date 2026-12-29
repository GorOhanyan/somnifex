"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Flag, Heart, MessageCircle, Pencil, Reply, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, btnGhost, btnPrimary, btnSm, chip, chipOn, field, fmtDate, plural, useMe } from "./api";

interface Item {
  id: number;
  parent_id: number | null;
  author: { name: string; avatar: string | null };
  body: string;
  status: "pending" | "published" | "rejected" | "hidden";
  note: string | null;
  likes: number;
  liked: boolean;
  mine: boolean;
  can_edit: boolean;
  created_at: string;
  edited_at: string | null;
  replies?: Item[];
}

interface Listing {
  total: number;
  comments: Item[];
}

function Avatar({ name, src }: { name: string; src: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt="" className="size-10 shrink-0 rounded-full object-cover" referrerPolicy="no-referrer" />;
  return (
    <span className="font-display flex size-10 shrink-0 items-center justify-center rounded-full bg-ochre text-[16px] font-medium text-ink" aria-hidden>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

function Composer({ placeholder, initial = "", submit, cancel, label }: { placeholder: string; initial?: string; label: string; submit: (text: string) => Promise<string | void>; cancel?: () => void }) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || text.trim().length < 2) return;
        setBusy(true);
        setMsg("");
        try {
          const note = await submit(text.trim());
          setText("");
          if (note) setMsg(note);
        } catch (err) {
          setMsg(err instanceof Error ? err.message : "Не удалось отправить");
        } finally {
          setBusy(false);
        }
      }}
    >
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={2000} placeholder={placeholder} aria-label={placeholder} className={`${field} h-auto resize-y py-3 leading-6`} />
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={busy || text.trim().length < 2} className={btnPrimary}>
          {label}
        </button>
        {cancel && (
          <button type="button" onClick={cancel} className={btnGhost}>
            Отмена
          </button>
        )}
        {msg && (
          <p className="text-[15px] text-ink-2" aria-live="polite">
            {msg}
          </p>
        )}
      </div>
    </form>
  );
}

export default function Comments({ target }: { target: string }) {
  const { status, user } = useMe();
  const [sort, setSort] = useState<"best" | "new">("best");
  const [data, setData] = useState<Listing | null>(null);
  const [off, setOff] = useState(false);
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [flash, setFlash] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await api<Listing>(`/comments?target=${encodeURIComponent(target)}&sort=${sort}`));
    } catch {
      setOff(true);
    }
  }, [target, sort]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load, status, user?.id]);

  const here = usePathname() || "/";
  if (off || status === "off") return null;
  const loginHref = `/voiti/?next=${encodeURIComponent(here)}`;

  async function post(text: string, parent?: number) {
    const r = await api<{ status: string; message: string }>("/comments", { body: { target, body: text, parent_id: parent } });
    setReplyTo(null);
    setFlash(r.status === "published" ? "" : r.message);
    await load();
    return r.status === "published" ? undefined : r.message;
  }

  async function act(fn: () => Promise<unknown>, message?: string) {
    try {
      await fn();
      if (message) setFlash(message);
      await load();
    } catch (e) {
      setFlash(e instanceof Error ? e.message : "Не удалось выполнить действие");
    }
  }

  const row = (c: Item, reply = false) => (
    <li key={c.id} className={reply ? "mt-4" : `bg-bg p-5 sm:p-7`}>
      <div className="flex gap-3">
        <Avatar name={c.author.name} src={c.author.avatar} />
        <div className="min-w-0 flex-1">
          <p className="text-[14px] text-ink-2">
            <b className="font-semibold text-ink">{c.author.name}</b>
            {` · ${fmtDate(c.created_at)}`}
            {c.edited_at ? " · изменён" : ""}
          </p>
          {editing === c.id ? (
            <div className="mt-2">
              <Composer
                label="Сохранить"
                placeholder="Текст комментария"
                initial={c.body}
                cancel={() => setEditing(null)}
                submit={async (t) => {
                  const r = await api<{ message: string; status: string }>(`/comments/${c.id}`, { method: "PATCH", body: { body: t } });
                  setEditing(null);
                  await load();
                  return r.status === "published" ? undefined : r.message;
                }}
              />
            </div>
          ) : (
            <p className="mt-2 text-[17px] leading-[1.5] whitespace-pre-wrap text-ink">{c.body}</p>
          )}
          {c.mine && c.status !== "published" && (
            <p className="mt-2 rounded-2xl bg-ochre px-4 py-2 text-[14px] text-ink">{c.status === "pending" ? "Ждёт проверки модератором, другие пока не видят" : `Не опубликован${c.note ? `: ${c.note.toLowerCase()}` : ""}`}</p>
          )}
          {c.status === "published" && (
            <div className="mt-3 -ml-3 flex flex-wrap items-center gap-1">
              <button
                type="button"
                disabled={!user}
                title={user ? undefined : "Войдите, чтобы ставить отметки"}
                onClick={() => act(() => api(`/comments/${c.id}/like`, { method: "POST", body: {} }))}
                aria-pressed={c.liked}
                className={`${btnSm} ${c.liked ? "text-candle" : ""}`}
              >
                <Heart className={`size-4 ${c.liked ? "fill-candle" : ""}`} strokeWidth={2} />
                {c.likes > 0 ? c.likes : "Нравится"}
              </button>
              {user && !reply && (
                <button type="button" onClick={() => setReplyTo(replyTo === c.id ? null : c.id)} className={btnSm}>
                  <Reply className="size-4" strokeWidth={2} />
                  Ответить
                </button>
              )}
              {user && !c.mine && (
                <button
                  type="button"
                  onClick={() => confirm("Отправить жалобу на этот комментарий?") && act(() => api(`/comments/${c.id}/report`, { body: {} }), "Спасибо, жалоба отправлена модератору")}
                  className={btnSm}
                >
                  <Flag className="size-4" strokeWidth={2} />
                  Пожаловаться
                </button>
              )}
            </div>
          )}
          {c.can_edit && editing !== c.id && (
            <div className="mt-1 -ml-3 flex gap-1">
              <button type="button" onClick={() => setEditing(c.id)} className={btnSm}>
                <Pencil className="size-4" strokeWidth={2} />
                Изменить
              </button>
              <button type="button" onClick={() => confirm("Удалить комментарий?") && act(() => api(`/comments/${c.id}`, { method: "DELETE" }))} className={btnSm}>
                <Trash2 className="size-4" strokeWidth={2} />
                Удалить
              </button>
            </div>
          )}
          {replyTo === c.id && (
            <div className="mt-3">
              <Composer label="Ответить" placeholder="Ваш ответ" submit={(t) => post(t, c.id)} cancel={() => setReplyTo(null)} />
            </div>
          )}
          {c.replies && c.replies.length > 0 && <ul className="mt-3 border-l-2 border-ink pl-4">{c.replies.map((r) => row(r, true))}</ul>}
        </div>
      </div>
    </li>
  );

  const total = data?.total ?? 0;
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-[20px] leading-tight font-medium">{data ? (total > 0 ? `${total} ${plural(total, ["комментарий", "комментария", "комментариев"])}` : "Комментарии") : "Комментарии"}</h3>
        {data && data.comments.length > 1 && (
          <div className="flex gap-2" role="group" aria-label="Сортировка">
            {(["best", "new"] as const).map((k) => (
              <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)} className={sort === k ? chipOn : chip}>
                {k === "best" ? "Лучшие" : "Новые"}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mb-6 rounded-3xl border-2 border-ink bg-card p-5 sm:p-6">
        {user ? (
          <>
            <p className="mb-3 text-[16px] font-medium">Оставить комментарий</p>
            <Composer label="Отправить" placeholder="Поделитесь мнением или опытом" submit={(t) => post(t)} />
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[16px] font-medium">Оставить комментарий</p>
              <p className="mt-1 text-[15px] text-ink-2">Нужен вход по ссылке на почту, пароль не требуется.</p>
            </div>
            <Link href={loginHref} className={btnPrimary}>
              Войти и написать
            </Link>
          </div>
        )}
      </div>
      {flash && (
        <p className="mb-4 text-[15px] text-ink-2" aria-live="polite">
          {flash}
        </p>
      )}
      {data && data.comments.length > 0 && <ul className="flex flex-col gap-1">{data.comments.map((c) => row(c))}</ul>}
      {data && data.comments.length === 0 && (
        <div className="flex items-center gap-4 bg-bg p-5 sm:p-7">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-lapis text-bg" aria-hidden>
            <MessageCircle className="size-5" strokeWidth={2} />
          </span>
          <p className="text-[16px] leading-[1.5] text-ink-2">Здесь пока тихо. Ваш комментарий станет первым.</p>
        </div>
      )}
    </div>
  );
}
