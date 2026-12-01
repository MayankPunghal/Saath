import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { VitePWA } from "vite-plugin-pwa";

// base "./" so the build works on GitHub Pages sub-paths and at the root in dev.
export default defineConfig({
  base: "./",
  plugins: [
    preact(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Saath", short_name: "Saath", description: "Plan the wedding together: guests, rooms, events, bookings.",
        start_url: "./", scope: "./", display: "standalone", orientation: "portrait",
        background_color: "#8A1F40", theme_color: "#5B1425",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: { navigateFallback: "index.html", globPatterns: ["**/*.{js,css,html,svg,png,ttf,woff2}"] },
    }),
  ],
});
