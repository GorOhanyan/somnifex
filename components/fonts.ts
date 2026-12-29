import { Onest, Unbounded, Noto_Sans_Armenian } from "next/font/google";

export const sans = Onest({ subsets: ["latin", "cyrillic"], weight: ["400", "500", "600"], variable: "--font-sans" });
export const display = Unbounded({ subsets: ["latin", "cyrillic"], weight: ["400", "500", "600"], variable: "--font-serif" });
export const sansHy = Noto_Sans_Armenian({ subsets: ["armenian"], variable: "--font-sans-hy" });

export const fontVars = [sans, display, sansHy].map((f) => f.variable).join(" ");
