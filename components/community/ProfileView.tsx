"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, btnGhost, btnPrimary, field, fmtDate, link, useMe } from "./api";

interface Mine {
  id: number;
  target: string;
  body: string;
  status: string;
  note: string | null;
  likes: number;
  created_at: string;
}

const STATUS: Record<string, string> = { published: "Опубликован", pending: "На проверке", rejected: "Отклонён", hidden: "Скрыт" };

export default function ProfileView() {
  const { status, user, reload } = useMe();
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [items, setItems] = useState<Mine[]>([]);

  useEffect(() => {
    if (!user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(user.name);
    api<{ comments: Mine[] }>("/me/comments").then((r) => setItems(r.comments)).catch(() => {});
  }, [user]);

  if (status === "loading") return <p className="text-ink-3">Загрузка</p>;
  if (status === "off") return <p className="text-ink-2">Профиль сейчас недоступен. Загляните позже.</p>;
  if (!user)
    return (
      <p className="text-ink-2">
        Чтобы открыть профиль, <Link href="/voiti/?next=/profil/" className={link}>войдите на сайт</Link>.
      </p>
    );

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/me", { body: { name } });
      setMsg("Имя сохранено");
      await reload();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Не удалось сохранить");
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
      <section className="self-start rounded-3xl border-2 border-ink bg-card p-6">
        <p className="text-[15px] text-ink-2">{user.email ?? "Вход через Telegram"}</p>
        <form onSubmit={save} className="mt-4 flex flex-col gap-3">
          <label htmlFor="pname" className="text-[15px] font-medium text-ink">
            Имя в комментариях
          </label>
          <input id="pname" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={40} className={field} />
          <div className="flex flex-wrap items-center gap-3">
            <button className={btnPrimary} disabled={name.trim() === user.name}>
              Сохранить
            </button>
            <button
              type="button"
              className={btnGhost}
              onClick={async () => {
                await api("/auth/logout", { method: "POST", body: {} }).catch(() => {});
                await reload();
              }}
            >
              Выйти
            </button>
            {user.admin && (
              <Link href="/admin/" className={link}>
                Модерация
              </Link>
            )}
            {msg && <span className="text-[15px] text-ink-2">{msg}</span>}
          </div>
        </form>
        <details className="mt-8 border-t border-ink/10 pt-5 text-[15px]">
          <summary className="cursor-pointer text-ink-2 hover:text-ink">Удалить аккаунт</summary>
          <p className="mt-3 max-w-[56ch] leading-[1.5] text-ink-2">
            Удалятся имя, почта или телефон, комментарии, оценки и отметки. Это отзыв согласия на обработку данных, восстановить аккаунт нельзя.
          </p>
          <button
            type="button"
            className="mt-3 min-h-10 rounded-full border-2 border-candle px-4 font-medium text-candle transition-colors hover:bg-candle hover:text-on-accent"
            onClick={async () => {
              if (!confirm("Удалить аккаунт навсегда?")) return;
              try {
                await api("/me", { method: "DELETE" });
                window.location.assign("/");
              } catch (e) {
                alert(e instanceof Error ? e.message : "Не удалось удалить аккаунт");
              }
            }}
          >
            Удалить навсегда
          </button>
        </details>
      </section>
      <section className="bg-raised p-6 sm:p-8">
        <h2 className="font-display mb-5 text-[clamp(22px,2.4vw,30px)] font-medium">Мои комментарии</h2>
        {items.length === 0 ? (
          <p className="text-[16px] text-ink-2">Вы пока ничего не писали. Комментарии можно оставлять под любым инструментом и статьёй.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {items.map((c) => (
              <li key={c.id} className="bg-bg p-5">
                <p className="text-[14px] text-ink-2">
                  <Link href={`/${c.target}/`} className="font-semibold text-ink underline decoration-2 underline-offset-4">
                    /{c.target}/
                  </Link>
                  {` · ${fmtDate(c.created_at)} · ${STATUS[c.status] ?? c.status}`}
                  {c.likes > 0 ? ` · отметок: ${c.likes}` : ""}
                </p>
                <p className="mt-2 text-[16px] leading-[1.5] whitespace-pre-wrap text-ink">{c.body}</p>
                {c.note && c.status !== "published" && <p className="mt-2 text-[14px] text-ink-2">{c.note}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
