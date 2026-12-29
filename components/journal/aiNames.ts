/** Names added from searches (Rust `/api/names`): AI described, shown in the catalog once approved. */
const API = process.env.API_URL ?? "http://127.0.0.1:8787";

export interface AiName {
  slug: string;
  name: string;
  gender: "m" | "f";
  letter: string;
  origin: string;
  meaning: string;
  description: string;
  approved: boolean;
}

async function get<T>(path: string, revalidate: number): Promise<T | null> {
  try {
    const r = await fetch(`${API}${path}`, { next: { revalidate }, signal: AbortSignal.timeout(4000) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function approvedNames(): Promise<AiName[]> {
  return (await get<{ names: AiName[] }>("/api/names/list", 600))?.names ?? [];
}

export async function aiName(slug: string): Promise<AiName | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  return get<AiName>(`/api/names/item/${slug}`, 300);
}
