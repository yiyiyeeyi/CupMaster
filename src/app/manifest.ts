import type { MetadataRoute } from "next";

/** PWA 資訊：品牌定稿（2026-12-14）的 icon，黑底紙白標誌；打開落在探索頁。 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CupMaster",
    short_name: "CupMaster",
    start_url: "/discover",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/monochrome-512.png", sizes: "512x512", type: "image/png", purpose: "monochrome" },
    ],
  };
}
