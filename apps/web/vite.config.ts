import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    ...(mode === "test"
      ? []
      : [
          VitePWA({
            registerType: "autoUpdate",
            injectRegister: null,
            includeAssets: [
              "icons/icon-192.png",
              "icons/icon-512.png",
              "icons/icon-maskable-512.png",
            ],
            manifest: {
              name: "YojanaSetu",
              short_name: "YojanaSetu",
              description:
                "Find Indian government welfare schemes you may qualify for. Your answers stay on this device.",
              lang: "en",
              start_url: "/",
              scope: "/",
              display: "standalone",
              theme_color: "#0B3D6F",
              background_color: "#F4F7FA",
              icons: [
                {
                  src: "/icons/icon-192.png",
                  sizes: "192x192",
                  type: "image/png",
                  purpose: "any",
                },
                {
                  src: "/icons/icon-512.png",
                  sizes: "512x512",
                  type: "image/png",
                  purpose: "any",
                },
                {
                  src: "/icons/icon-maskable-512.png",
                  sizes: "512x512",
                  type: "image/png",
                  purpose: "maskable",
                },
              ],
            },
            workbox: {
              globPatterns: [
                "**/*.{js,css,html,json,ico,png,svg,webmanifest,woff2}",
              ],
              navigateFallback: "/index.html",
              cleanupOutdatedCaches: true,
              clientsClaim: true,
              skipWaiting: true,
            },
          }),
        ]),
  ],
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
  test: {
    environment: "jsdom",
    include: ["src/__tests__/**/*.test.{ts,tsx}"],
    exclude: ["e2e/**", "node_modules/**", "dist/**"],
    setupFiles: ["./src/test/setup.ts"],
    testTimeout: 60000,
    restoreMocks: true,
  },
}));
