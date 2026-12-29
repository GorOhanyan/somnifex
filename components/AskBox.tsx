"use client";
import { useRouter } from "next/navigation";
import { ArrowUp } from "lucide-react";
import { useState } from "react";

/** Home-page entry to the dream reader: writes the dream, opens the chat and sends it. */
export default function AskBox({ lang, placeholder, button }: { lang: "hy" | "ru"; placeholder: string; button: string }) {
  const [v, setV] = useState("");
  const router = useRouter();
  const go = () => v.trim() && router.push(`${""}/agent/?send=1&q=${encodeURIComponent(v.trim())}`);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
      className="rounded-3xl border-2 border-ink bg-card p-3 text-ink focus-within:shadow-[0_0_0_4px_var(--ochre)]"
    >
      <textarea
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            go();
          }
        }}
        rows={3}
        maxLength={1500}
        placeholder={placeholder}
        aria-label={placeholder}
        className="block w-full resize-none bg-transparent px-2 py-1 text-[17px] leading-6 text-ink outline-none placeholder:text-ink-3"
      />
      <div className="flex justify-end">
        <button
          disabled={!v.trim()}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-candle px-6 text-[16px] font-semibold text-on-accent transition-colors duration-150 hover:bg-candle-deep disabled:opacity-40"
        >
          {button}
          <ArrowUp className="size-[18px]" strokeWidth={2} />
        </button>
      </div>
    </form>
  );
}
