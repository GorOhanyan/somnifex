"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { mdToHtml } from "@/lib/markdown";
import { btnGhost, btnPrimary } from "./api";

interface Pending {
  slug: string;
  name: string;
  gender: "m" | "f";
  origin: string;
  meaning: string;
  description: string;
}

/** Names added from searches by AI: approve to show them in the catalog, or delete. */
export default function AdminNames() {
  const [items, setItems] = useState<Pending[] | null>(null);
  const [open, setOpen] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/names/pending", { credentials: "same-origin", cache: "no-store" });
      if (!r.ok) throw new Error();
      setItems((await r.json()).names);
    } catch {
      setMsg("Не удалось загрузить новые имена");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function decide(slug: string, approve: boolean) {
    if (!approve && !confirm("Удалить это имя?")) return;
    const r = await fetch(`/api/names/decide/${slug}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ approve }),
    });
    setMsg(r.ok ? "" : "Не удалось выполнить действие");
    await load();
  }

  return (
    <section>
      <p className="mb-5 max-w-[60ch] text-[15px] text-ink-2">
        Имена, которых не было в справочнике: их нашли в поиске, ИИ проверил и описал. После одобрения имя попадает в каталог и в поисковики.
      </p>
      {msg && <p className="mb-4 text-[15px] text-ink-2">{msg}</p>}
      {items === null ? null : items.length === 0 ? (
        <p className="text-ink-2">Новых имён нет.</p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {items.map((n) => (
            <li key={n.slug} className="rounded-3xl bg-raised p-5 sm:p-6">
              <p className="text-[14px] text-ink-2">
                {n.gender === "m" ? "Мужское" : "Женское"}
                {n.origin ? ` · ${n.origin}` : ""}
              </p>
              <h3 className="mt-1 font-display text-[22px] leading-tight font-medium">
                <Link href={`/imena/${n.slug}/`} className="underline decoration-2 underline-offset-4">
                  {n.name}
                </Link>
              </h3>
              <p className="mt-2 text-[16px] leading-[1.5]">{n.meaning}</p>
              {open === n.slug ? (
                <div className="prose-dream mt-4 !text-[15px]" dangerouslySetInnerHTML={{ __html: mdToHtml(n.description, () => null) }} />
              ) : (
                <button className="mt-3 text-[14px] font-medium underline decoration-2 underline-offset-4" onClick={() => setOpen(n.slug)}>
                  Показать описание
                </button>
              )}
              <div className="mt-4 flex flex-wrap gap-2 [&>button]:min-h-10 [&>button]:px-4 [&>button]:text-[14px]">
                <button className={btnPrimary} onClick={() => decide(n.slug, true)}>
                  Одобрить
                </button>
                <button className={btnGhost} onClick={() => decide(n.slug, false)}>
                  Удалить
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
