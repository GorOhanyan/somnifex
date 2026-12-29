import fs from "node:fs";
import path from "node:path";
import type { DayText, SignText } from "./api";

const dir = path.join(process.cwd(), "data", "moon");
const read = <T,>(f: string): T => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as T;

export const lunarDays = (): DayText[] => read<DayText[]>("days.json");
export const lunarDay = (n: number) => lunarDays().find((d) => d.n === n);
export const moonSigns = (): SignText[] => read<SignText[]>("signs.json");
