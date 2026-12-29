import type { Metadata, Viewport } from "next";
import RegisterSW from "@/components/pwa/RegisterSW";
import ScrollTop from "@/components/ScrollTop";
import { fontVars } from "@/components/fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://erazahan.info"),
  title: { default: "Сонник — толкование снов | Somnifex", template: "%s | Somnifex" },
  description: "Традиционные армянские толкования снов и современные объяснения символов сновидений.",
  applicationName: "Somnifex",
  appleWebApp: { capable: true, title: "Somnifex", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#F3EBDB",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={fontVars}>
      <body className="flex min-h-screen flex-col">
        {children}
        <RegisterSW />
        <ScrollTop />
      </body>
    </html>
  );
}
