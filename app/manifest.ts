import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Somnifex — сонник, гороскопы, таро",
    short_name: "Somnifex",
    description: "Сонник, гороскоп на сегодня, карта дня таро, натальная карта и лунный календарь.",
    lang: "ru",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F3EBDB",
    theme_color: "#F3EBDB",
    categories: ["lifestyle", "entertainment"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Гороскоп на сегодня", url: "/goroskop/", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Карта дня", url: "/taro/", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Сонник", url: "/sonnik/", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Луна сегодня", url: "/luna/", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
