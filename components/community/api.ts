"use client";
import { useCallback, useEffect, useState } from "react";

export interface CommunityUser {
  id: string;
  email: string | null;
  name: string;
  avatar: string | null;
  admin: boolean;
  banned: boolean;
  created_at: string;
}

export class ApiFail extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** JSON request to the community API. Throws ApiFail with a Russian message from the server. */
export async function api<T = unknown>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/community${path}`, {
      method: init?.method ?? (init?.body !== undefined ? "POST" : "GET"),
      headers: init?.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiFail(0, "Нет связи с сервером");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiFail(res.status, (data as { message?: string }).message ?? "Что-то пошло не так");
  return data as T;
}

/** Current account. `off` means the community backend is unavailable (no database): hide the whole block. */
export function useMe() {
  const [state, setState] = useState<{ status: "loading" | "off" | "ready"; user: CommunityUser | null }>({ status: "loading", user: null });
  const reload = useCallback(async () => {
    try {
      const r = await api<{ user: CommunityUser | null }>("/me");
      setState({ status: "ready", user: r.user });
    } catch {
      setState({ status: "off", user: null });
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);
  return { ...state, reload };
}

/** Russian plural: plural(5, ["оценка", "оценки", "оценок"]) */
export function plural(n: number, forms: [string, string, string]) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}

export function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}

import { btnPrimary as _primary, btnSecondary as _secondary, chip as _chip, chipOn as _chipOn, input as _input, link as _link } from "../ui";

export const btnPrimary = _primary;
export const link = _link;
export const chip = _chip;
export const chipOn = _chipOn;
export const btnGhost = _secondary;
export const field = _input;
/** Compact pill actions inside comment threads (min height 36). */
export const btnSm =
  "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-ink-2 transition-colors duration-150 hover:bg-ink hover:text-bg disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-ink-2";
