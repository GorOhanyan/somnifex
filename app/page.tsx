import type { Metadata } from "next";
import { PortalHome } from "@/components/home/PortalHome";

export const revalidate = 3600;
export const metadata: Metadata = {
  title: { absolute: "Somnifex — сонник, гороскоп и карта дня" },
  description: "Армянский сонник, гороскоп на сегодня для 12 знаков, карта дня таро, натальная карта и лунный календарь.",
};

export default function Page() {
  return <PortalHome />;
}
