import type { Metadata } from "next";
import Shell from "@/components/Shell";
import { PageHero } from "@/components/ui";
import AuthForm from "@/components/community/AuthForm";

export const metadata: Metadata = {
  title: "Вход на сайт",
  description: "Войдите без пароля: по ссылке на почту, через VK или Telegram, чтобы оставлять комментарии.",
  robots: { index: false },
};

function Visual() {
  return (
    <svg viewBox="0 0 400 300" className="mx-auto hidden w-full max-w-[420px] md:block" aria-hidden>
      <path d="M40 300 V150 a80 80 0 0 1 160 0 V300Z" fill="var(--lapis)" />
      <circle cx="120" cy="120" r="26" fill="var(--ochre)" />
      <rect x="204" y="190" width="156" height="110" fill="var(--candle)" />
      <path d="M204 190 a78 78 0 0 1 156 0Z" fill="var(--text)" />
      <circle cx="330" cy="70" r="40" fill="var(--ochre)" />
      <path d="M330 30 a40 40 0 0 0 0 80Z" fill="var(--text)" />
    </svg>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  return (
    <Shell lang="ru">
      <PageHero title="Вход" lead="Нужен, чтобы писать комментарии и отвечать другим читателям. Оценивать страницы можно без входа." visual={<Visual />}>
        <div className="max-w-[440px]">
          <AuthForm next={safe} error={error} />
        </div>
      </PageHero>
    </Shell>
  );
}
