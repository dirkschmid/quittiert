import { execSync } from "node:child_process";
import type { NextConfig } from "next";
import pkg from "./package.json" with { type: "json" };

/** Commit des Builds: aus Git, auf Fly.io (ohne .git im Build) per --build-arg GIT_SHA. */
function gitCommit(): string {
  if (process.env.GIT_SHA) return process.env.GIT_SHA.slice(0, 7);
  try {
    return execSync("git rev-parse --short=7 HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "";
  }
}

const nextConfig: NextConfig = {
  // Versionsanzeige (Sidebar, Einstellungen → System), beim Build fest eingesetzt
  env: {
    APP_VERSION: pkg.version,
    APP_COMMIT: gitCommit(),
    APP_BUILT_AT: new Date().toISOString(),
  },
  // Eigenständiger Server unter .next/standalone (für das NAS, siehe scripts/deploy-nas.sh)
  output: "standalone",
  // Zur Laufzeit per Pfad gelesene Dateien, die die Analyse nicht sieht: Schriften fürs PDF, OCR-Sprachpakete
  outputFileTracingIncludes: {
    "/*": [
      "node_modules/@fontsource/{inter,roboto,roboto-mono,merriweather,jetbrains-mono}/files/*-latin-*-normal.woff",
      "node_modules/@tesseract.js-data/{deu,eng}/4.0.0_best_int/*.traineddata.gz",
      // pdf.js lädt seinen Worker dynamisch (Textebene von PDF-Belegen, ZUGFeRD-Anhänge)
      "node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
      // Tesseract startet einen eigenen Worker-Prozess, dessen Dateien die Analyse nicht findet
      "node_modules/{tesseract.js,tesseract.js-core,bmp-js,idb-keyval,is-url,node-fetch,whatwg-url,tr46,webidl-conversions,regenerator-runtime,wasm-feature-detect,zlibjs}/**/*",
    ],
  },
  // Laufzeitdaten, Geheimnisse und Entwicklungsdateien gehören nie in den Build
  outputFileTracingExcludes: {
    // Hinweis: instrumentation.ts zieht storage/ trotzdem in .next/standalone – deshalb filtert
    // scripts/deploy-nas.sh das Paket selbst und bricht ab, wenn Daten oder .env enthalten wären.
    "/*": ["storage/**", ".env*", "e2e/**", "docs/**", "test-results/**", "playwright-report/**", ".git/**", "src/**/__tests__/**", "**/*.db"],
  },
  // Alte Adressen aus 0.95: Projekte lagen unter Kunden, seit 0.96 haben sie einen eigenen Menüpunkt
  redirects: async () => [
    { source: "/kunden/projekte", destination: "/projekte", permanent: false },
    { source: "/kunden/projekte/:id", destination: "/projekte/:id", permanent: false },
  ],
  cacheComponents: true,
  partialPrefetching: true,
  // Native/Worker-basierte Pakete nicht bündeln (Tesseract startet eigene Worker-Threads, pdf.js lädt seinen Worker
  // dynamisch, ssh2 lädt optional eine native Krypto-Erweiterung)
  serverExternalPackages: ["tesseract.js", "pdfjs-dist", "ssh2"],
  experimental: {
    // Vorlagen enthalten Logos als Data-URL (max. 500 KB → ~700 KB Base64)
    serverActions: { bodySizeLimit: "2mb" },
    // Belege dürfen 15 MB groß sein (MAX_RECEIPT_BYTES). Next.js schneidet Anfragen sonst ohne Fehler bei 10 MB ab
    proxyClientMaxBodySize: "16mb",
  },
  turbopack: {
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
