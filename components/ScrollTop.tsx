"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Next skips scrolling to the top when the first element is a sticky header (mobile shell); do it on every page change. */
export default function ScrollTop() {
  const path = usePathname();
  useEffect(() => {
    if (!window.location.hash) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [path]);
  return null;
}
