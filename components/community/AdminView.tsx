"use client";
import { BookUser, Bot, FileText, Gauge, KeyRound, Layers, MessageSquareText, Users } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, btnGhost, btnPrimary, fmtDate, link, useMe } from "./api";
import { AiSettings, card, LegalSettings, LoginSettings, Status } from "./AdminAuth";
import AdminDecks, { type AdminDeck } from "./AdminDecks";
import AdminNames from "./AdminNames";

interface QItem {
  id: number;
  target: string;
  body: string;
  status: string;
  note: string | null;
  created_at: string;
  author: { id: string; name: string; email: string | null; banned: boolean };
  reports: number;
  reasons: string[];
}
interface Target {
  target: string;
  comments: number;
  votes: number;
  avg: number | null;
}
interface Stats {
  users: number;
  comments: number;
  pending: number;
  votes: number;
}
interface UserStats {
  total: number;
  day: number;
  week: number;
  month: number;
  banned: number;
  signed_in: number;
  by: { password: number; vk: number; telegram: number; google: number; email: number };
}
interface UserItem {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  admin: boolean;
  banned: boolean;
  created_at: string;
  via: string[];
  comments: number;
}

const TABS = [
  { id: "overview", label: "Обзор", icon: Gauge },
  { id: "moderation", label: "Модерация", icon: MessageSquareText },
  { id: "names", label: "Имена", icon: BookUser },
  { id: "decks", label: "Колоды", icon: Layers },
  { id: "users", label: "Пользователи", icon: Users },
  { id: "login", label: "Вход", icon: KeyRound },
  { id: "ai", label: "ИИ", icon: Bot },
  { id: "legal", label: "Документы", icon: FileText },
] as const;
type Tab = (typeof TABS)[number]["id"];

const h2 = "font-display text-[24px] leading-tight font-medium";
const btnSmall = "[&>button]:min-h-9 [&>button]:px-4 [&>button]:text-[14px]";

function Stat({ label, value, note, accent }: { label: string; value: number | string; note?: string; accent?: boolean }) {
  return (
    <div className={`rounded-3xl p-5 ${accent ? "bg-ochre" : "bg-raised"}`}>
      <div className="text-[14px] text-ink-2">{label}</div>
      <div className="font-display mt-3 text-[34px] leading-none font-medium tabular-nums">{value}</div>
      {note && <div className="mt-2 text-[13px] text-ink-2">{note}</div>}
    </div>
  );
}

function Moderation({ queue, run }: { queue: QItem[]; run: (fn: () => Promise<unknown>) => void }) {
  if (queue.length === 0) return <p className="text-ink-2">Очередь пуста: новых комментариев и жалоб нет.</p>;
  return (
    <ul className="grid gap-3 lg:grid-cols-2">
      {queue.map((c) => (
        <li key={c.id} className={card}>
          <p className="text-[14px] text-ink-2">
            <Link href={`/${c.target}/`} className="font-medium text-ink underline decoration-1 underline-offset-4">
              /{c.target}/
            </Link>
            {` · ${c.author.name}${c.author.email ? ` (${c.author.email})` : ""} · ${fmtDate(c.created_at)}`}
          </p>
          <p className="mt-2 text-[16px] leading-[1.5] whitespace-pre-wrap text-ink">{c.body}</p>
          <p className="mt-2 text-[14px] text-ink-2">
            {c.status === "pending" ? "Ждёт решения" : "Опубликован"}
            {c.note ? `. ${c.note}` : ""}
            {c.reports > 0 ? `. Жалоб: ${c.reports}` : ""}
            {c.reasons.length > 0 ? ` (${c.reasons.join("; ")})` : ""}
          </p>
          <div className={`mt-4 flex flex-wrap gap-2 ${btnSmall}`}>
            <button className={btnPrimary} onClick={() => run(() => api(`/admin/comments/${c.id}/approve`, { body: {} }))}>
              Опубликовать
            </button>
            <button className={btnGhost} onClick={() => run(() => api(`/admin/comments/${c.id}/reject`, { body: {} }))}>
              Отклонить
            </button>
            <button className={btnGhost} onClick={() => run(() => api(`/admin/comments/${c.id}/hide`, { body: {} }))}>
              Скрыть
            </button>
            {!c.author.banned && (
              <button className={btnGhost} onClick={() => confirm(`Заблокировать ${c.author.name}? Все его комментарии будут скрыты.`) && run(() => api(`/admin/users/${c.author.id}/ban`, { body: { banned: true } }))}>
                Заблокировать автора
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function TopPages({ targets }: { targets: Target[] }) {
  if (targets.length === 0) return <p className="text-ink-2">Комментариев и оценок пока нет.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[15px] tabular-nums">
        <thead className="text-[13px] text-ink-3">
          <tr>
            <th className="pb-2 font-normal">Страница</th>
            <th className="pb-2 text-right font-normal">Комментарии</th>
            <th className="pb-2 text-right font-normal">Оценки</th>
            <th className="pb-2 text-right font-normal">Средняя</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ink/10">
          {targets.map((t) => (
            <tr key={t.target}>
              <td className="py-2.5 pr-4">
                <Link href={`/${t.target}/`} className="text-ink underline decoration-1 underline-offset-4">
                  /{t.target}/
                </Link>
              </td>
              <td className="py-2.5 text-right">{t.comments}</td>
              <td className="py-2.5 text-right">{t.votes}</td>
              <td className="py-2.5 text-right">{t.avg?.toFixed(1).replace(".", ",") ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function UsersTab({ stats, users, run, meId }: { stats: UserStats | null; users: UserItem[]; run: (fn: () => Promise<unknown>) => void; meId: string }) {
  const by = stats
    ? ([
        ["Пароль", stats.by.password],
        ["VK", stats.by.vk],
        ["Telegram", stats.by.telegram],
        ["Ссылка на почту", stats.by.email],
        ["Google", stats.by.google],
      ] as const)
    : [];
  const max = Math.max(1, ...by.map(([, n]) => n));
  return (
    <div className="grid gap-4">
      {stats && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Всего" value={stats.total} note={stats.banned ? `заблокировано ${stats.banned}` : undefined} />
          <Stat label="За сутки" value={stats.day} />
          <Stat label="За 7 дней" value={stats.week} />
          <Stat label="За 30 дней" value={stats.month} note={`входили ${stats.signed_in}`} />
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className={`${card} self-start`}>
          <h3 className="mb-3 text-[17px] font-medium">Последние пользователи</h3>
          {users.length === 0 ? (
            <p className="text-ink-2">Пока никого.</p>
          ) : (
            <ul className="divide-y divide-ink/10">
              {users.map((u) => (
                <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium">
                      {u.name}
                      {u.admin && <span className="ml-2 text-[13px] font-normal text-lapis">админ</span>}
                      {u.banned && <span className="ml-2 text-[13px] font-normal text-candle">заблокирован</span>}
                    </div>
                    <div className="truncate text-[13px] text-ink-3">
                      {[u.email, u.phone].filter(Boolean).join(" · ") || "без контактов"} · {u.via.join(", ") || "—"} · {fmtDate(u.created_at)}
                      {u.comments > 0 ? ` · комментариев ${u.comments}` : ""}
                    </div>
                  </div>
                  {!u.admin && u.id !== meId && (
                    <button
                      className="min-h-9 rounded-full px-3 text-[14px] text-ink-2 transition-colors hover:bg-ink/5 hover:text-ink"
                      onClick={() => (u.banned || confirm(`Заблокировать ${u.name}? Его комментарии будут скрыты.`)) && run(() => api(`/admin/users/${u.id}/ban`, { body: { banned: !u.banned } }))}
                    >
                      {u.banned ? "Разблокировать" : "Заблокировать"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={`${card} self-start`}>
          <h3 className="mb-4 text-[17px] font-medium">Как входят</h3>
          <ul className="grid gap-3">
            {by.map(([k, n]) => (
              <li key={k}>
                <div className="flex justify-between text-[14px]">
                  <span className="text-ink-2">{k}</span>
                  <span className="tabular-nums">{n}</span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-ink/10">
                  <div className="h-full rounded-full bg-lapis" style={{ width: `${(n / max) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function AdminView({ decks }: { decks: AdminDeck[] }) {
  const { status, user } = useMe();
  const [tab, setTab] = useState<Tab>("overview");
  const [queue, setQueue] = useState<QItem[]>([]);
  const [targets, setTargets] = useState<Target[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [ustats, setUstats] = useState<UserStats | null>(null);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [ai, setAi] = useState<boolean | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1);
      if (TABS.some((t) => t.id === h)) setTab(h as Tab);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  useEffect(() => {
    // Center the active tab inside the tab strip only (scrollIntoView would also shift the page).
    const el = document.querySelector<HTMLElement>('nav[aria-label="Разделы админки"] [aria-current="page"]');
    const strip = el?.parentElement;
    if (el && strip) strip.scrollLeft = el.offsetLeft - (strip.clientWidth - el.clientWidth) / 2;
  }, [tab, user]);

  const load = useCallback(async () => {
    try {
      const [q, t, s, us, ul] = await Promise.all([
        api<{ items: QItem[] }>("/admin/queue"),
        api<{ items: Target[] }>("/admin/targets"),
        api<Stats>("/admin/stats"),
        api<UserStats>("/admin/users/stats"),
        api<{ items: UserItem[] }>("/admin/users"),
      ]);
      setQueue(q.items);
      setTargets(t.items);
      setStats(s);
      setUstats(us);
      setUsers(ul.items);
      setMsg("");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Не удалось загрузить данные");
    }
    fetch("/api/health", { cache: "no-store" })
      .then((r) => r.json())
      .then((h: { ai?: boolean }) => setAi(!!h.ai))
      .catch(() => setAi(null));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (user?.admin) void load();
  }, [user, load]);

  const run = useCallback(
    async (fn: () => Promise<unknown>) => {
      try {
        await fn();
        await load();
      } catch (e) {
        setMsg(e instanceof Error ? e.message : "Не удалось выполнить действие");
      }
    },
    [load],
  );

  function go(t: Tab) {
    setTab(t);
    history.replaceState(null, "", `#${t}`);
  }

  if (status === "loading") return <p className="text-ink-3">Загрузка</p>;
  if (status === "off") return <p className="text-ink-2">База данных недоступна.</p>;
  if (!user?.admin)
    return (
      <p className="text-ink-2">
        Раздел только для администратора.{" "}
        <Link href="/voiti/?next=/admin/" className={link}>
          Войти
        </Link>
      </p>
    );

  const counts: Partial<Record<Tab, number>> = { moderation: queue.length };
  const title = TABS.find((t) => t.id === tab)!.label;

  return (
    <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
      <nav aria-label="Разделы админки" className="sticky top-[57px] z-30 -mx-4 mb-6 bg-bg px-4 py-2 sm:-mx-6 sm:px-6 md:top-0 lg:top-6 lg:mx-0 lg:mb-0 lg:self-start lg:p-0">
        <div className="relative flex gap-1 overflow-x-auto [scrollbar-width:none] lg:flex-col">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => go(id)}
              aria-current={tab === id ? "page" : undefined}
              className={`flex min-h-10 shrink-0 items-center gap-2.5 rounded-full px-4 text-[15px] transition-colors duration-150 lg:rounded-xl lg:px-3 ${tab === id ? "bg-ink text-bg" : "text-ink-2 hover:bg-ink/5 hover:text-ink"}`}
            >
              <Icon className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
              {label}
              {!!counts[id] && <span className={`ml-auto rounded-full px-1.5 text-[12px] tabular-nums ${tab === id ? "bg-bg/20" : "bg-ochre text-ink"}`}>{counts[id]}</span>}
            </button>
          ))}
        </div>
      </nav>

      <section className="min-w-0">
        <h2 className={`${h2} mb-5 hidden lg:block`}>{title}</h2>
        {msg && <p className="mb-4 text-[15px] text-candle">{msg}</p>}

        {tab === "overview" && (
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Пользователи" value={ustats?.total ?? stats?.users ?? "—"} note={ustats ? `+${ustats.week} за неделю` : undefined} />
              <Stat label="Комментарии" value={stats?.comments ?? "—"} />
              <Stat label="На проверке" value={queue.length} accent={queue.length > 0} />
              <Stat label="Оценки" value={stats?.votes ?? "—"} />
            </div>
            <div className={`${card} flex flex-wrap items-center gap-x-6 gap-y-2`}>
              <span className="text-[15px] font-medium">ИИ</span>
              {ai === null ? <Status tone="off">Нет данных</Status> : ai ? <Status tone="ok">Подключён</Status> : <Status tone="warn">Нет ключа</Status>}
              {!ai && (
                <button className="text-[14px] text-lapis underline-offset-4 hover:underline" onClick={() => go("ai")}>
                  Настроить
                </button>
              )}
            </div>
            <div className={card}>
              <h3 className="mb-3 text-[17px] font-medium">Самые обсуждаемые страницы</h3>
              <TopPages targets={targets} />
            </div>
          </div>
        )}
        {tab === "moderation" && <Moderation queue={queue} run={run} />}
        {tab === "names" && <AdminNames />}
        {tab === "decks" && <AdminDecks decks={decks} />}
        {tab === "users" && <UsersTab stats={ustats} users={users} run={run} meId={user.id} />}
        {tab === "login" && <LoginSettings />}
        {tab === "legal" && <LegalSettings />}
        {tab === "ai" && (
          <AiSettings />
        )}
      </section>
    </div>
  );
}
