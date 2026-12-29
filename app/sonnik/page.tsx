import type { Metadata } from "next";
import { SonnikPage } from "@/components/pages";
export const metadata: Metadata = { title: "Сонник — толкование снов по армянскому соннику" };
export default function Page() { return <SonnikPage lang="ru" />; }
