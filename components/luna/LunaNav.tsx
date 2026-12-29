"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { chip, chipOn } from "@/components/ui";

const TABS = [
  { href: "/luna/", label: "Сегодня" },
  { href: "/luna/kalendar/", label: "Календарь" },
  { href: "/luna/bez-kursa/", label: "Луна без курса" },
  { href: "/luna/strizhki/", label: "Стрижки" },
  { href: "/luna/posevnoi-kalendar/", label: "Посев" },
  { href: "/luna/lunnyi-den-rozhdeniya/", label: "Лунный день рождения" },
  { href: "/luna/lunnye-dni/", label: "Лунные дни" },
];

export function LunaNav() {
  const path = usePathname() ?? "";
  return (
    <nav aria-label="Раздел «Луна»" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      {TABS.map((t) => {
        const on = t.href === "/luna/" ? path === "/luna/" || path === "/luna" : path.startsWith(t.href.replace(/\/$/, ""));
        return (
          <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={`shrink-0 whitespace-nowrap ${on ? chipOn : chip}`}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
