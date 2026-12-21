import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "NABZ ASHA workspace", short_name: "NABZ ASHA", start_url: "/asha", scope: "/",
    display: "standalone", background_color: "#f4f8f7", theme_color: "#0c605b",
    icons: [{ src: "/asha-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/asha-icon-512.png", sizes: "512x512", type: "image/png" }] };
}
