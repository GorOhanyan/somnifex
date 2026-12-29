/** Letter values from the old Armenian numerology table: position in the alphabet reduced to 1-9. */
const TABLE: Record<number, string[]> = {
  1: ["Ա", "Ժ", "Ճ", "Ռ", "Օ"],
  2: ["Բ", "Ի", "Մ", "Ս", "Ֆ"],
  3: ["Գ", "Լ", "Յ", "Վ"],
  4: ["Դ", "Խ", "Ն", "Տ"],
  5: ["Ե", "Ծ", "Շ", "Ր"],
  6: ["Զ", "Կ", "Ո", "Ց"],
  7: ["Է", "Հ", "Չ", "ՈՒ"],
  8: ["Ը", "Ձ", "Պ", "Փ"],
  9: ["Թ", "Ղ", "Ջ", "Ք"],
};
export const LETTER_VALUE: Record<string, number> = Object.fromEntries(
  Object.entries(TABLE).flatMap(([n, ls]) => ls.map((l) => [l, Number(n)])),
);

/** Cyrillic letters mapped to their nearest Armenian letter, for names typed in Russian. */
const CYR: Record<string, string> = {
  а: "Ա", б: "Բ", в: "Վ", г: "Գ", д: "Դ", е: "Ե", ё: "Ե", ж: "Ժ", з: "Զ", и: "Ի", й: "Յ", к: "Կ", л: "Լ", м: "Մ",
  н: "Ն", о: "Ո", п: "Պ", р: "Ր", с: "Ս", т: "Տ", у: "ՈՒ", ф: "Ֆ", х: "Խ", ц: "Ց", ч: "Չ", ш: "Շ", щ: "Շ",
  ы: "Ը", э: "Է", ю: "ՅՈՒ", я: "ՅԱ",
};

export const digitalRoot = (n: number): number => {
  while (n > 9) n = String(n).split("").reduce((s, d) => s + Number(d), 0);
  return n;
};

/** Normalise a name to upper-case Armenian letters; the digraph ու/ՈՒ counts as one letter (7). */
export function toArmenian(name: string): string[] {
  const out: string[] = [];
  const s = name.toLocaleUpperCase("hy").replace(/ՈՒ/g, "\u0000");
  for (const ch of s) {
    if (ch === "\u0000") out.push("ՈՒ");
    else if (LETTER_VALUE[ch]) out.push(ch);
    else {
      const c = CYR[ch.toLowerCase()];
      if (c) out.push(...(c === "ՅՈՒ" ? ["Յ", "ՈՒ"] : c === "ՅԱ" ? ["Յ", "Ա"] : [c]));
    }
  }
  return out;
}

export function nameNumber(name: string): { parts: { word: string; digits: number[]; sum: number }[]; total: number; result: number } | null {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const parts = words
    .map((w) => {
      const digits = toArmenian(w).map((l) => LETTER_VALUE[l]);
      return { word: w, digits, sum: digits.reduce((a, b) => a + b, 0) };
    })
    .filter((p) => p.digits.length);
  if (!parts.length) return null;
  const total = parts.reduce((a, p) => a + p.sum, 0);
  return { parts, total, result: digitalRoot(total) };
}

export function birthNumber(day: number, month: number, year: number): { total: number; result: number } {
  const s = (n: number) => String(n).split("").reduce((a, d) => a + Number(d), 0);
  const total = s(month) + s(day) + s(year);
  return { total, result: digitalRoot(total) };
}

/** Old Armenian method of important years: next = year + digit sum of year. */
export function importantYears(birth: number, count = 8): { year: number; add: number; next: number }[] {
  const out: { year: number; add: number; next: number }[] = [];
  let y = birth;
  for (let i = 0; i < count; i++) {
    const add = String(y).split("").reduce((a, d) => a + Number(d), 0);
    const next = y + add;
    out.push({ year: y, add, next });
    y = next;
  }
  return out;
}
