import fs from "node:fs";
import path from "node:path";
import { DOCS, type DocSlug } from "./legal-docs";

const API = process.env.API_URL ?? "http://127.0.0.1:8787";
const DIR = path.join(process.cwd(), "data", "legal");

export { DOCS };
export const EDITION = "17 декабря 2026 года";

export interface Operator {
  operator: string;
  inn: string;
  address: string;
  email: string;
  rkn: string;
}

/** Operator details entered in the admin panel (Админка → Документы). */
export async function getOperator(): Promise<Operator> {
  const empty: Operator = { operator: "", inn: "", address: "", email: "", rkn: "" };
  try {
    const r = await fetch(`${API}/api/community/legal`, { next: { revalidate: 60 } });
    return r.ok ? { ...empty, ...(await r.json()) } : empty;
  } catch {
    return empty;
  }
}

const MISSING = "(не указано)";

export function readDoc(slug: DocSlug, op: Operator): string {
  const vars: Record<string, string> = {
    date: EDITION,
    site: "somnifex.ru",
    operator: op.operator || MISSING,
    inn: op.inn,
    address: op.address || MISSING,
    email: op.email || MISSING,
    rkn: op.rkn || "сведения подаются",
  };
  // A private person has no INN/OGRN to show: drop the ", {{inn}}" part when it is empty.
  const md = fs.readFileSync(path.join(DIR, `${slug}.md`), "utf8").replace(/, \{\{inn\}\}/g, op.inn ? ", {{inn}}" : "");
  return md.replace(/\{\{(\w+)\}\}/g, (_m, k: string) => vars[k] ?? "");
}

export const docHref = (slug: string) => (slug === "profil" ? "/profil/" : DOCS.some((d) => d.slug === slug) ? `/dokumenty/${slug}/` : null);
