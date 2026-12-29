"use client";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { getChoice, onChoice, siteConfig, type SiteConfig } from "@/lib/consent";

type Ya = { Context: { AdvManager: { render: (o: { blockId: string; renderTo: string }) => void } } };
declare global {
  interface Window {
    yaContextCb?: Array<() => void>;
    Ya?: Ya;
    ym?: (...a: unknown[]) => void;
  }
}

function useConsented(): SiteConfig | null {
  const [cfg, setCfg] = useState<SiteConfig | null>(null);
  useEffect(() => {
    let alive = true;
    const check = () => void siteConfig().then((c) => alive && setCfg(getChoice() === "all" ? c : null));
    check();
    const off = onChoice(check);
    return () => {
      alive = false;
      off();
    };
  }, []);
  return cfg;
}

function addScript(id: string, src: string) {
  if (document.getElementById(id)) return;
  const s = document.createElement("script");
  s.id = id;
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

/** Loads the Yandex ad system and Metrika once, after consent. Mounted in the layout shell. */
export function YandexLoader() {
  const cfg = useConsented();
  const path = usePathname();
  useEffect(() => {
    if (!cfg) return;
    if (cfg.rsa.length) {
      window.yaContextCb ??= [];
      addScript("ya-rtb", "https://yandex.ru/ads/system/context.js");
    }
    if (cfg.metrika && !window.ym) {
      const q: unknown[][] = [];
      const ym = (...a: unknown[]) => void q.push(a);
      (ym as unknown as { a: unknown[][]; l: number }).a = q;
      (ym as unknown as { l: number }).l = Date.now();
      window.ym = ym;
      addScript("ya-metrika", "https://mc.yandex.ru/metrika/tag.js");
      window.ym(Number(cfg.metrika), "init", { webvisor: false, clickmap: true, trackLinks: true, accurateTrackBounce: true, defer: true });
    }
  }, [cfg]);
  useEffect(() => {
    if (cfg?.metrika && window.ym) window.ym(Number(cfg.metrika), "hit", window.location.href);
  }, [cfg, path]);
  return null;
}

const NO_ADS = /^\/(voiti|profil|admin|dokumenty|offline)\//;

/** One RSA block. `slot` picks the n-th block id from the admin settings; nothing renders without consent. */
export default function AdSlot({ slot = 0, className = "" }: { slot?: number; className?: string }) {
  const cfg = useConsented();
  const path = usePathname();
  const id = `yandex_rtb_${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const block = NO_ADS.test(path) ? undefined : cfg?.rsa[slot];
  useEffect(() => {
    if (!block) return;
    window.yaContextCb ??= [];
    window.yaContextCb.push(() => window.Ya?.Context.AdvManager.render({ blockId: block, renderTo: id }));
  }, [block, id, path]);
  if (!block) return null;
  return (
    <aside aria-label="Реклама" className={`mx-auto max-w-[820px] px-4 sm:px-6 ${className}`}>
      <div className="mb-2 text-[12px] text-ink-3">Реклама</div>
      <div id={id} key={path} className="min-h-[90px]" />
    </aside>
  );
}
