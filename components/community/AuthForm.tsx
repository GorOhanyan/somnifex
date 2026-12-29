"use client";
import { KeyRound, Mail, Send } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, btnGhost, btnPrimary, field, link, useMe } from "./api";

interface Providers {
  email: boolean;
  smtp: boolean;
  telegram: string | null;
  vk: boolean;
  google: boolean;
  password: boolean;
  signup: boolean;
  bootstrap: boolean;
}

const ERRORS: Record<string, string> = {
  link: "Ссылка недействительна или устарела. Запросите новую",
  banned: "Этот аккаунт заблокирован",
  server: "Сервер не смог завершить вход, попробуйте ещё раз",
  telegram: "Не удалось подтвердить вход через Telegram",
  telegram_off: "Вход через Telegram пока не настроен",
  signup_off: "Регистрация новых пользователей пока закрыта",
  vk: "Не удалось подтвердить вход через VK",
  vk_off: "Вход через VK пока не настроен",
  google: "Не удалось подтвердить вход через Google",
  google_off: "Вход через Google пока не настроен",
};

function VkMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="currentColor">
      <path d="M12.8 17.5C6.3 17.5 2.6 13 2.4 5.6h3.3c.1 5.4 2.5 7.7 4.4 8.2V5.6H13v4.7c1.9-.2 3.8-2.3 4.5-4.7h3.1c-.5 2.9-2.7 5-4.2 5.9 1.5.7 4 2.6 4.9 6h-3.4c-.7-2.3-2.6-4.1-4.9-4.3v4.3h-.2Z" />
    </svg>
  );
}

/** Two separate ticks: consent to data processing must stand apart from other documents (152-ФЗ ст. 9 ч. 1). */
function Consent({ value, onChange }: { value: [boolean, boolean]; onChange: (v: [boolean, boolean]) => void }) {
  const box = "mt-0.5 size-5 shrink-0 accent-[var(--text)]";
  const a = "underline underline-offset-4 hover:text-ink";
  return (
    <div className="flex flex-col gap-2.5 text-[14px] leading-[1.45] text-ink-2">
      <label className="flex gap-3">
        <input type="checkbox" required className={box} checked={value[0]} onChange={(e) => onChange([e.target.checked, value[1]])} />
        <span>
          Даю{" "}
          <Link href="/dokumenty/soglasie/" target="_blank" className={a}>
            согласие на обработку персональных данных
          </Link>
        </span>
      </label>
      <label className="flex gap-3">
        <input type="checkbox" required className={box} checked={value[1]} onChange={(e) => onChange([value[0], e.target.checked])} />
        <span>
          Принимаю{" "}
          <Link href="/dokumenty/pravila/" target="_blank" className={a}>
            пользовательское соглашение
          </Link>{" "}
          и{" "}
          <Link href="/dokumenty/politika/" target="_blank" className={a}>
            политику конфиденциальности
          </Link>
        </span>
      </label>
    </div>
  );
}

/** Phone or email plus a password. Sign-up needs no confirmation code. */
function PasswordForm({ next, onError, canRegister, consent, setConsent, onMode }: { next: string; onError: (m: string) => void; canRegister: boolean; consent: [boolean, boolean]; setConsent: (v: [boolean, boolean]) => void; onMode: (m: "login" | "register") => void }) {
  const [mode, setModeState] = useState<"login" | "register">("login");
  const setMode = (m: "login" | "register") => {
    setModeState(m);
    onMode(m);
  };
  const agreed = consent[0] && consent[1];
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    onError("");
    try {
      await api(mode === "login" ? "/auth/login" : "/auth/register", { body: { login, password, name: mode === "register" ? name : undefined, consent: mode === "register" ? agreed : undefined } });
      window.location.assign(next);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Не удалось войти");
      setBusy(false);
    }
  }

  const tab = (m: "login" | "register", label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === m}
      onClick={() => setMode(m)}
      className={`rounded-full px-4 py-1.5 text-[15px] transition-colors ${mode === m ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"}`}
    >
      {label}
    </button>
  );

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {canRegister && (
        <div role="tablist" className="mb-1 flex gap-1 self-start rounded-full border-2 border-ink p-1">
          {tab("login", "Вход")}
          {tab("register", "Регистрация")}
        </div>
      )}
      {mode === "register" && (
        <>
          <label htmlFor="pw-name" className="text-[15px] font-medium text-ink">
            Как вас называть
          </label>
          <input id="pw-name" autoComplete="nickname" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Имя" className={field} />
        </>
      )}
      <label htmlFor="pw-login" className="text-[15px] font-medium text-ink">
        Телефон или почта
      </label>
      <input id="pw-login" required autoComplete="username" inputMode="email" value={login} onChange={(e) => setLogin(e.target.value)} placeholder="+7 900 000-00-00 или name@yandex.ru" className={field} />
      <p className="-mt-1 text-[13px] text-ink-3">Почта подходит только российская: Яндекс, Mail.ru, Рамблер. Так требует закон</p>
      <label htmlFor="pw-pass" className="text-[15px] font-medium text-ink">
        Пароль
      </label>
      <input
        id="pw-pass"
        type="password"
        required
        minLength={6}
        autoComplete={mode === "login" ? "current-password" : "new-password"}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder={mode === "register" ? "Не короче 6 символов" : ""}
        className={field}
      />
      {mode === "register" && <Consent value={consent} onChange={setConsent} />}
      <button disabled={busy || !login || password.length < 6 || (mode === "register" && !agreed)} className={btnPrimary}>
        <KeyRound className="size-5" strokeWidth={2} />
        {mode === "login" ? "Войти" : "Создать аккаунт"}
      </button>
    </form>
  );
}

function TelegramButton({ bot, next }: { bot: string; next: string }) {
  useEffect(() => {
    const host = document.getElementById("tg-login");
    if (!host || host.childElementCount) return;
    const s = document.createElement("script");
    s.src = "https://telegram.org/js/telegram-widget.js?22";
    s.async = true;
    s.setAttribute("data-telegram-login", bot);
    s.setAttribute("data-size", "large");
    s.setAttribute("data-radius", "24");
    s.setAttribute("data-request-access", "write");
    s.setAttribute("data-auth-url", `/api/community/auth/telegram?next=${encodeURIComponent(next)}`);
    host.appendChild(s);
  }, [bot, next]);
  return <div id="tg-login" className="min-h-10" />;
}

export default function AuthForm({ next = "/", error }: { next?: string; error?: string }) {
  const { status, user } = useMe();
  const [prov, setProv] = useState<Providers | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<null | { dev: boolean }>(null);
  const [showLink, setShowLink] = useState(false);
  const [pwMode, setPwMode] = useState<"login" | "register">("login");
  const [consent, setConsent] = useState<[boolean, boolean]>([false, false]);
  const agreed = consent[0] && consent[1];
  const [msg, setMsg] = useState(error ? (ERRORS[error] ?? "Не удалось войти") : "");

  useEffect(() => {
    api<Providers>("/auth/providers").then(setProv).catch(() => setProv(null));
  }, []);

  if (status === "off") return <p className="text-ink-2">Вход и комментарии сейчас недоступны. Загляните позже.</p>;
  if (user)
    return (
      <p className="text-ink-2">
        Вы вошли как <span className="text-ink">{user.name}</span>.{" "}
        <Link className={link} href={next}>
          Вернуться на страницу
        </Link>
      </p>
    );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      const r = await api<{ sent: boolean; dev?: boolean }>("/auth/email", { body: { email, next, consent: agreed } });
      setSent({ dev: !r.sent });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Не удалось отправить письмо");
    } finally {
      setBusy(false);
    }
  }

    return (
    <div className="flex flex-col gap-8">
      {prov?.password !== false && <PasswordForm next={next} onError={setMsg} canRegister={!!prov && (prov.signup || prov.bootstrap)} consent={consent} setConsent={setConsent} onMode={setPwMode} />}
      {sent ? (
        <div className="rounded-3xl bg-ochre p-6">
          <p className="text-[18px] font-semibold text-ink">Письмо отправлено на {email}</p>
          <p className="mt-2 text-[16px] leading-[1.5] text-ink">
            {sent.dev ? "Почта на сервере ещё не настроена: ссылка для входа записана в журнал сервера." : "Перейдите по ссылке из письма, она действует 20 минут. Проверьте папку со спамом, если письма нет."}
          </p>
        </div>
      ) : !showLink || (prov && !prov.email) ? null : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <label htmlFor="email" className="text-[15px] font-medium text-ink">
            Почта
          </label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@yandex.ru" className={field} />
          <button disabled={busy || !email} className={btnPrimary}>
            <Mail className="size-5" strokeWidth={2} />
            Получить ссылку для входа
          </button>
          <p className="text-[15px] text-ink-2">Пароль не нужен: мы пришлём одноразовую ссылку.</p>
        </form>
      )}
      {msg && (
        <p className="rounded-2xl bg-candle px-4 py-3 text-[15px] text-on-accent" role="alert">
          {msg}
        </p>
      )}
      <div className="flex flex-col gap-3 border-t-2 border-ink pt-6">
        <p className="text-[15px] text-ink-2">Или войдите через</p>
        {prov?.signup && pwMode !== "register" && (
          <>
            <p className="text-[14px] text-ink-3">Если аккаунта ещё нет, он будет создан. Для этого нужны обе отметки</p>
            <Consent value={consent} onChange={setConsent} />
          </>
        )}
        {prov?.email && !showLink && !sent && (
          <button type="button" onClick={() => setShowLink(true)} className={btnGhost}>
            <Mail className="size-5" strokeWidth={2} aria-hidden />
            Ссылку на почту
          </button>
        )}
        {prov?.vk ? (
          <a
            href={`/api/community/auth/vk/start?next=${encodeURIComponent(next)}`}
            className={btnGhost}
            onClick={(e) => {
              if (prov.signup && !agreed) {
                e.preventDefault();
                setMsg("Отметьте согласие на обработку данных и пользовательское соглашение");
              }
            }}
          >
            <VkMark />
            Войти через VK
          </a>
        ) : (
          <>
            <button type="button" disabled className={btnGhost} aria-describedby="vk-note">
              <VkMark />
              VK
            </button>
            {prov && (
              <p id="vk-note" className="-mt-1 text-[14px] text-ink-3">
                Вход через VK пока не подключён.
              </p>
            )}
          </>
        )}
        {prov?.google && (
          <a href={`/api/community/auth/google/start?next=${encodeURIComponent(next)}`} className={btnGhost}>
            Google
          </a>
        )}
        {prov?.telegram ? (
          <div className="flex items-center gap-3">
            <Send className="size-5 text-ink-2" strokeWidth={2} aria-hidden />
            <TelegramButton bot={prov.telegram} next={next} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
