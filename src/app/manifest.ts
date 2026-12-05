import type { MetadataRoute } from "next";
import { APP_DESCRIPTION, APP_NAME, APP_TAGLINE, ICON_VERSION } from "@/lib/brand";

/** Web-App-Manifest: macht die Buchhaltung auf dem Handy als App installierbar (iOS: Teilen → Zum Home-Bildschirm). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP_NAME}: ${APP_TAGLINE}`,
    short_name: APP_NAME,
    description: APP_DESCRIPTION,
    lang: "de",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f1f2ef",
    theme_color: "#161616",
    icons: [
      { src: `/icon-192.png?v=${ICON_VERSION}`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `/icon-512.png?v=${ICON_VERSION}`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `/icon-maskable-512.png?v=${ICON_VERSION}`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
