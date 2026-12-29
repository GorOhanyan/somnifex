"use client";
import { ChevronDown } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, btnPrimary, field } from "./api";

export interface Field {
  provider: string;
  key: string;
  label: string;
  secret: boolean;
  set: boolean;
  value: string;
  source: "admin" | "env" | "default";
}

const SOURCE: Record<Field["source"], string> = { admin: "из админки", env: "из .env", default: "по умолчанию" };

/** Settings stored on the server (admin panel wins over .env). Shared by the Вход and ИИ tabs. */
export function useSettings() {
  const [fields, setFields] = useState<Field[] | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setFields((await api<{ fields: Field[] }>("/admin/auth-settings")).fields);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Не удалось загрузить настройки");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const save = useCallback(async (values: Record<string, string>) => {
    setBusy(true);
    try {
      setFields((await api<{ fields: Field[] }>("/admin/auth-settings", { body: { values } })).fields);
      setMsg("");
      return true;
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Не удалось сохранить");
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const get = (key: string) => fields?.find((f) => f.key === key);
  return { fields, msg, busy, save, get };
}

export type Settings = ReturnType<typeof useSettings>;

export function Switch({ on, label, disabled, onChange }: { on: boolean; label: string; disabled?: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-150 disabled:opacity-50 ${on ? "bg-lapis" : "bg-ink/20"}`}
    >
      <span className={`absolute top-1 left-1 size-5 rounded-full bg-bg shadow-sm transition-transform duration-150 ${on ? "translate-x-5" : ""}`} />
    </button>
  );
}

export function Status({ tone, children }: { tone: "ok" | "warn" | "off"; children: React.ReactNode }) {
  const dot = tone === "ok" ? "bg-[#3f8a4f]" : tone === "warn" ? "bg-ochre" : "bg-ink/30";
  return (
    <span className="inline-flex items-center gap-1.5 text-[14px] text-ink-2">
      <span className={`size-2 rounded-full ${dot}`} />
      {children}
    </span>
  );
}

/** Text inputs for settings; only changed values are sent. Empty value returns to .env. */
function Fields({ s, keys }: { s: Settings; keys: string[] }) {
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [models, setModels] = useState<Record<string, string[]>>({});
  const list = keys.map((k) => s.get(k)).filter((f): f is Field => !!f);
  const changed = list.filter((f) => draft[f.key] !== undefined);

  async function loadModels(key: string) {
    try {
      const r = await api<{ models: string[] }>(`/admin/ai-models/${key.startsWith("TIMEWEB") ? "timeweb" : "openrouter"}`);
      setModels((m) => ({ ...m, [key]: r.models }));
    } catch (e) {
      alert(e instanceof Error ? e.message : "Не удалось получить модели");
    }
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await s.save(Object.fromEntries(changed.map((f) => [f.key, draft[f.key]])))) setDraft({});
      }}
    >
      {list.map((f) => (
        <label key={f.key} className="grid gap-1.5">
          <span className="flex items-baseline justify-between gap-3 text-[14px] text-ink-2">
            {f.label}
            {f.set && <span className="text-[13px] text-ink-3">{SOURCE[f.source]}</span>}
          </span>
          <input
            className={`${field} !min-h-11 !text-[15px]`}
            list={f.key.endsWith("_MODEL") ? `${f.key}-list` : undefined}
            type={f.secret ? "password" : "text"}
            autoComplete="off"
            spellCheck={false}
            placeholder={f.secret ? (f.set ? `${f.value}, введите новый, чтобы заменить` : "Не задан") : "Не задан"}
            value={draft[f.key] ?? (f.secret ? "" : f.value)}
            onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
          />
          {f.key.endsWith("_MODEL") && (
            <>
              <datalist id={`${f.key}-list`}>
                {(models[f.key] ?? []).map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
              <button type="button" className="justify-self-start text-[14px] text-lapis underline-offset-4 hover:underline" onClick={() => void loadModels(f.key)}>
                {models[f.key] ? `Доступно моделей: ${models[f.key].length}, выберите в поле` : "Показать доступные модели"}
              </button>
            </>
          )}
        </label>
      ))}
      {changed.length > 0 && (
        <div className="flex gap-2">
          <button type="submit" className={`${btnPrimary} !min-h-10 !px-5 !text-[15px]`} disabled={s.busy}>
            Сохранить
          </button>
          <button type="button" className="px-3 text-[15px] text-ink-2 hover:text-ink" onClick={() => setDraft({})}>
            Отменить
          </button>
        </div>
      )}
    </form>
  );
}

interface Provider {
  id: string;
  name: string;
  hint: string;
  keys: string[];
  required: string[];
}

const LOGIN: Provider[] = [
  { id: "password", name: "Телефон или почта и пароль", hint: "Без кодов подтверждения. Почта — только с доменов из списка ниже (российские сервисы)", keys: ["EMAIL_DOMAINS"], required: [] },
  { id: "vk", name: "VK ID", hint: "id.vk.com → приложение «Сайт». Адрес возврата: https://somnifex.ru/api/community/auth/vk/callback", keys: ["VK_CLIENT_ID"], required: ["VK_CLIENT_ID"] },
  { id: "telegram", name: "Telegram", hint: "Иностранный сервис: по 149-ФЗ ст. 8 входить через него российским пользователям нельзя, штраф по КоАП 13.55. Бот из @BotFather, домен сайта задаётся командой /setdomain", keys: ["TELEGRAM_BOT_USERNAME", "TELEGRAM_BOT_TOKEN"], required: ["TELEGRAM_BOT_USERNAME", "TELEGRAM_BOT_TOKEN"] },
  { id: "email", name: "Ссылка на почту", hint: "Одноразовая ссылка через SMTP. Без SMTP письма не уходят", keys: ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"], required: ["SMTP_HOST", "SMTP_FROM"] },
  { id: "google", name: "Google", hint: "Иностранный сервис: по закону включать нельзя. Адрес возврата: https://somnifex.ru/api/community/auth/google/callback", keys: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"], required: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"] },
];

const isOn = (s: Settings, id: string) => s.get(`AUTH_${id.toUpperCase()}_ENABLED`)?.value === "1";

function ProviderRow({ s, p }: { s: Settings; p: Provider }) {
  const [open, setOpen] = useState(false);
  const on = isOn(s, p.id);
  const missing = p.required.filter((k) => !s.get(k)?.set);
  return (
    <li className="py-4">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[16px] font-medium">{p.name}</div>
          <div className="mt-1">
            {!on ? <Status tone="off">Выключен</Status> : missing.length ? <Status tone="warn">Включён, но не настроен</Status> : <Status tone="ok">Работает</Status>}
          </div>
        </div>
        {p.keys.length > 0 && (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-[14px] text-ink-2 transition-colors hover:bg-ink/5 hover:text-ink">
            Ключи
            <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={1.75} />
          </button>
        )}
        <Switch on={on} label={`${p.name}: ${on ? "выключить" : "включить"}`} disabled={s.busy} onChange={() => void s.save({ [`AUTH_${p.id.toUpperCase()}_ENABLED`]: on ? "0" : "1" })} />
      </div>
      {open && (
        <div className="mt-4 rounded-2xl bg-bg p-4 sm:p-5">
          <p className="mb-4 text-[14px] leading-[1.5] [overflow-wrap:anywhere] text-ink-3">{p.hint}</p>
          <Fields s={s} keys={p.keys} />
        </div>
      )}
    </li>
  );
}

export const card = "rounded-3xl bg-raised p-5 sm:p-6";

export function LoginSettings() {
  const s = useSettings();
  if (!s.fields) return <p className="text-ink-3">{s.msg || "Загрузка"}</p>;
  const signup = isOn(s, "signup");
  return (
    <div className="grid gap-4 [&>*]:min-w-0">
      {s.msg && <p className="text-[15px] text-candle">{s.msg}</p>}
      <div className={`${card} flex items-center gap-4`}>
        <div className="flex-1">
          <div className="text-[17px] font-medium">Регистрация новых пользователей</div>
          <p className="mt-1 text-[14px] text-ink-2">{signup ? "Открыта: любой может создать аккаунт" : "Закрыта: входят только уже зарегистрированные"}</p>
        </div>
        <Switch on={signup} label={signup ? "Закрыть регистрацию" : "Открыть регистрацию"} disabled={s.busy} onChange={() => void s.save({ AUTH_SIGNUP_ENABLED: signup ? "0" : "1" })} />
      </div>
      <div className={card}>
        <h3 className="text-[17px] font-medium">Способы входа</h3>
        <ul className="mt-1 divide-y divide-ink/10">
          {LOGIN.map((p) => (
            <ProviderRow key={p.id} s={s} p={p} />
          ))}
        </ul>
      </div>
      <p className="text-[13px] text-ink-3">Значения из админки главнее .env сервера. Пустое поле возвращает значение из .env. Секреты видны только по последним 4 символам.</p>
    </div>
  );
}

const LEGAL_KEYS = ["LEGAL_OPERATOR", "LEGAL_INN", "LEGAL_ADDRESS", "LEGAL_EMAIL", "LEGAL_RKN"];

/** Operator details shown in the privacy policy, consent and terms. */
export function LegalSettings() {
  const s = useSettings();
  if (!s.fields) return <p className="text-ink-3">{s.msg || "Загрузка"}</p>;
  const missing = ["LEGAL_OPERATOR", "LEGAL_ADDRESS", "LEGAL_EMAIL"].filter((k) => !s.get(k)?.set);
  return (
    <div className="grid gap-4 [&>*]:min-w-0">
      {s.msg && <p className="text-[15px] text-candle">{s.msg}</p>}
      <div className={card}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-[17px] font-medium">Оператор персональных данных</h3>
          {missing.length ? <Status tone="warn">Заполните {missing.length} из 3</Status> : <Status tone="ok">Заполнено</Status>}
        </div>
        <p className="mb-4 text-[14px] leading-[1.5] text-ink-3">
          Эти данные подставляются в политику, согласие и соглашение на странице /dokumenty/. По 149-ФЗ ст. 10 владелец сайта указывает имя, адрес и почту. Частному лицу ИНН не нужен.
        </p>
        <Fields s={s} keys={LEGAL_KEYS} />
      </div>
      <div className={card}>
        <h3 className="text-[17px] font-medium">Реклама и статистика Яндекса</h3>
        <p className="mb-4 mt-1 text-[14px] leading-[1.5] text-ink-3">
          Блоки показываются только тем, кто нажал «Принять» в плашке cookie. Первый блок — внизу каждой страницы, второй — после толкования сна. Без ID ничего не грузится.
        </p>
        <Fields s={s} keys={["ADS_RSA_BLOCKS", "METRIKA_ID"]} />
      </div>
      <div className={card}>
        <h3 className="text-[17px] font-medium">Что сделать самому</h3>
        <ul className="mt-3 grid list-disc gap-2 pl-5 text-[15px] leading-[1.5] text-ink-2">
          <li>Подать уведомление об обработке персональных данных на pd.rkn.gov.ru, затем вписать номер из реестра выше.</li>
          <li>Если включён OpenRouter, указать в уведомлении трансграничную передачу (США) или оставить только Timeweb AI.</li>
          <li>Подтвердить личность владельца домена у регистратора.</li>
          <li>Для дохода от РСЯ — оформить самозанятость в «Мой налог» и выдавать чек на каждую выплату Яндекса (6% с выплат от компаний).</li>
        </ul>
      </div>
    </div>
  );
}

const AI = [
  { id: "openrouter", name: "OpenRouter", keys: ["OPENROUTER_API_KEY", "OPENROUTER_MODEL"] },
  { id: "timeweb", name: "Timeweb AI", keys: ["TIMEWEB_API_KEY", "TIMEWEB_MODEL"] },
];

export function AiSettings() {
  const s = useSettings();
  if (!s.fields) return <p className="text-ink-3">{s.msg || "Загрузка"}</p>;
  const main = s.get("AI_PROVIDER")?.value === "timeweb" ? "timeweb" : "openrouter";
  return (
    <div className="grid gap-4 [&>*]:min-w-0">
      {s.msg && <p className="text-[15px] text-candle">{s.msg}</p>}
      <div className={card}>
        <div className="text-[17px] font-medium">Основной провайдер</div>
        <p className="mt-1 text-[14px] text-ink-2">Отвечает первым. Если он недоступен, запрос уходит второму. Timeweb AI работает в России; OpenRouter — в США, это трансграничная передача данных</p>
        <div role="radiogroup" className="mt-4 inline-flex rounded-full bg-bg p-1">
          {AI.map((a) => (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={main === a.id}
              disabled={s.busy}
              onClick={() => main !== a.id && void s.save({ AI_PROVIDER: a.id })}
              className={`min-h-9 rounded-full px-4 text-[15px] transition-colors duration-150 ${main === a.id ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"}`}
            >
              {a.name}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {AI.map((a) => {
          const ready = a.keys.every((k) => s.get(k)?.set);
          return (
            <div key={a.id} className={card}>
              <div className="mb-4 flex items-center justify-between gap-3">
                <h3 className="text-[17px] font-medium">{a.name}</h3>
                {ready ? <Status tone="ok">{main === a.id ? "Основной" : "Запасной"}</Status> : <Status tone="off">Нет ключа или модели</Status>}
              </div>
              <Fields s={s} keys={a.keys} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
