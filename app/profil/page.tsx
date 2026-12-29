import type { Metadata } from "next";
import Shell from "@/components/Shell";
import { PageHero } from "@/components/ui";
import ProfileView from "@/components/community/ProfileView";

export const metadata: Metadata = { title: "Профиль", description: "Ваше имя на сайте и ваши комментарии.", robots: { index: false } };

export default function Page() {
  return (
    <Shell lang="ru">
      <div className="[&>section]:md:grid-cols-1 [&>section]:md:pb-10">
        <PageHero title="Профиль" />
      </div>
      <div className="mx-auto max-w-[1320px] px-4 pb-28 sm:px-6 md:pb-20">
        <ProfileView />
      </div>
    </Shell>
  );
}
