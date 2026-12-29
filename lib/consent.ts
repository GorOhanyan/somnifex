"use client";
/** Cookie choice and the public site config (ads, analytics). Ads load only after "all". */

export type Choice = "all" | "necessary" | null;
const KEY = "erz_cookie";
const EVT = "erz-consent";

export function getChoice(): Choice {
  try {
    const v = localStorage.getItem(KEY);
    return v === "all" || v === "necessary" ? v : null;
  } catch {
    return null;
  }
}

export function setChoice(c: Choice) {
  try {
    if (c) localStorage.setItem(KEY, c);
    else localStorage.removeItem(KEY);
  } catch {
    /* storage blocked */
  }
  window.dispatchEvent(new Event(EVT));
}

export function onChoice(fn: () => void) {
  window.addEventListener(EVT, fn);
  return () => window.removeEventListener(EVT, fn);
}

export interface SiteConfig {
  rsa: string[];
  metrika: string;
}

let cfg: Promise<SiteConfig> | null = null;
export function siteConfig(): Promise<SiteConfig> {
  cfg ??= fetch("/api/community/legal")
    .then((r) => (r.ok ? r.json() : {}))
    .then((j: { rsa?: string; metrika?: string }) => ({
      rsa: (j.rsa ?? "").split(/[\s,]+/).filter((x) => /^R-A-\d+-\d+$/.test(x)),
      metrika: /^\d+$/.test(j.metrika ?? "") ? (j.metrika as string) : "",
    }))
    .catch(() => ({ rsa: [], metrika: "" }));
  return cfg;
}
