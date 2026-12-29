"use client";
import Link from "next/link";
import { ArrowUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t, type Lang } from "@/lib/i18n";
import { mdToHtml } from "@/lib/markdown";
import { MoonMark } from "./Moon";

interface Msg {
  role: "user" | "assistant";
  content: string;
  sources?: { s: string; t: string }[];
}

export default function DreamChat({ lang, initial = "", autoSend = false }: { lang: Lang; initial?: string; autoSend?: boolean }) {
  const s = t[lang];
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState(initial);
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const sent = useRef(false);

  async function send(textArg?: string) {
    const text = (textArg ?? input).trim();
    if (!text || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: text }];
    setMsgs([...next, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    const patch = (fn: (m: Msg) => Msg) => setMsgs((cur) => cur.map((m, i) => (i === cur.length - 1 ? fn(m) : m)));
    try {
      const res = await fetch("/api/dream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.map(({ role, content }) => ({ role, content })) }),
      });
      if (!res.ok || !res.body) throw new Error(String(res.status));
      const src = JSON.parse(decodeURIComponent(res.headers.get("X-Sources") ?? "[]"));
      patch((m) => ({ ...m, sources: src }));
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const d = line.slice(5).trim();
          if (!d || d === "[DONE]") continue;
          try {
            const delta = JSON.parse(d).choices?.[0]?.delta?.content;
            if (delta) patch((m) => ({ ...m, content: m.content + delta }));
          } catch {}
        }
        end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
      }
    } catch {
      patch((m) => ({ ...m, content: m.content || s.error }));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (autoSend && initial && !sent.current) {
      sent.current = true;
      send(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col gap-6">
      {msgs.length > 0 && (
        <div className="flex flex-col gap-6">
          {msgs.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="rise ml-auto max-w-[85%] whitespace-pre-wrap rounded-3xl rounded-br-md bg-raised px-5 py-3 text-[16px] leading-6 text-ink">
                {m.content}
              </div>
            ) : (
              <div key={i} className="rise flex gap-3">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-ink">
                  <MoonMark className="size-[18px] text-ochre" />
                </span>
                <div className="min-w-0 flex-1">
                  {m.content ? (
                    <div className="prose-dream prose-chat" dangerouslySetInnerHTML={{ __html: mdToHtml(m.content, () => null) }} />
                  ) : (
                    busy && i === msgs.length - 1 && <p className="text-[17px] leading-7 text-ink-3">{s.thinking}…</p>
                  )}
                  {m.sources && m.sources.length > 0 && m.content && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[15px]">
                      <span className="text-ink-3">{s.sources}</span>
                      {m.sources.map((x) => (
                        <Link
                          key={x.s}
                          href={`${""}/${x.s}/`}
                          className="inline-flex min-h-9 items-center rounded-full border-2 border-ink px-3 font-medium text-ink transition-colors duration-150 hover:bg-ink hover:text-bg"
                        >
                          {x.t}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ),
          )}
          <div ref={end} />
        </div>
      )}
      <form
        className="sticky bottom-4 rounded-3xl border-2 border-ink bg-card p-3 focus-within:shadow-[0_0_0_4px_var(--ochre)]"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={msgs.length ? 2 : 4}
          maxLength={1500}
          placeholder={s.agentPlaceholder}
          aria-label={s.agentPlaceholder}
          className="block w-full resize-none bg-transparent px-2 py-1 text-[17px] leading-6 text-ink outline-none placeholder:text-ink-3"
        />
        <div className="flex justify-end">
          <button
            disabled={busy || !input.trim()}
            aria-label={s.send}
            className="flex size-12 items-center justify-center rounded-full bg-candle text-on-accent transition-colors duration-150 hover:bg-candle-deep disabled:opacity-40"
          >
            <ArrowUp className="size-5" strokeWidth={2} />
          </button>
        </div>
      </form>
      <p className="mt-2 px-2 text-[13px] text-ink-3">
        Отвечает искусственный интеллект. Это не совет врача или психолога.{" "}
        <a href="/dokumenty/politika/" className="underline underline-offset-4 hover:text-ink">
          Как мы обращаемся с текстом
        </a>
      </p>
    </div>
  );
}
