"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getChoice, onChoice, setChoice, siteConfig } from "@/lib/consent";

/**
 * Cookie notice. With ads or analytics configured it asks for a choice: Yandex cookies load only after «Принять».
 * Without them it only informs, since the site then sets necessary cookies only.
 */
export default function CookieNote() {
  const [show, setShow] = useState(false);
  const [extra, setExtra] = useState(false);
  useEffect(() => {
    let alive = true;
    const check = () =>
      void siteConfig().then((c) => {
        if (!alive) return;
        setExtra(c.rsa.length > 0 || !!c.metrika);
        setShow(getChoice() === null);
      });
    check();
    const off = onChoice(check);
    return () => {
      alive = false;
      off();
    };
  }, []);
  if (!show) return null;
  return (
    <div
      role="region"
      aria-label="Файлы cookie"
      className="fixed inset-x-3 bottom-[calc(74px+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-[600px] flex-col gap-3 rounded-2xl bg-ink p-4 text-[14px] leading-[1.45] text-bg shadow-[0_8px_32px_rgb(0_0_0/0.18)] sm:flex-row sm:items-center sm:gap-4 md:bottom-6 md:left-6 md:mx-0"
    >
      <p className="flex-1">
        {extra
          ? "Необходимые cookie нужны для входа. С вашего согласия Яндекс ставит cookie для рекламы и статистики посещений."
          : "Сайт использует только необходимые cookie: для входа и защиты от накруток. Рекламы и сторонних счётчиков нет."}{" "}
        <Link href="/dokumenty/cookies/" className="underline underline-offset-4">
          Подробнее
        </Link>
      </p>
      <div className="flex shrink-0 gap-2">
        {extra && (
          <button type="button" onClick={() => setChoice("necessary")} className="min-h-10 rounded-full px-3 text-bg/80 transition-colors hover:text-bg">
            Только необходимые
          </button>
        )}
        <button type="button" onClick={() => setChoice("all")} className="min-h-10 rounded-full bg-bg px-4 font-medium text-ink transition-colors hover:bg-ochre">
          {extra ? "Принять" : "Понятно"}
        </button>
      </div>
    </div>
  );
}

/** Footer link that brings the notice back. */
export function CookieSettings({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => setChoice(null)}>
      Настройки cookie
    </button>
  );
}
