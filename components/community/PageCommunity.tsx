"use client";
import { usePathname } from "next/navigation";
import CommunityBlock from "./CommunityBlock";

/** Pages without a rating/discussion block: home, account pages, admin, pure lists and redirects. */
const SKIP = [/^\/$/, /^\/voiti\//, /^\/profil\//, /^\/admin\//, /^\/dokumenty\//, /^\/alphabet\//, /^\/sonnik\/$/];

/** Rating + comments under every tool, article, dream entry and card; the target is the page path. */
export default function PageCommunity() {
  const path = usePathname() || "/";
  if (SKIP.some((r) => r.test(path))) return null;
  const target = decodeURIComponent(path).replace(/^\/+|\/+$/g, "");
  if (!target) return null;
  return <CommunityBlock key={target} target={target} />;
}
