import { AgentPage } from "@/components/pages";
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; send?: string }> }) {
  const sp = await searchParams;
  return <AgentPage lang="ru" q={sp.q} send={sp.send === "1"} />;
}
