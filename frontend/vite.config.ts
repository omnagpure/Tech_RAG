import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import foundations from "../backend/app/foundations.json" with { type: "json" };

export default defineConfig({
  // Bundle only the public citation allowlist, without the passage text.
  define: {
    __FOUNDATION_LINKS__: JSON.stringify(
      foundations.map(({ technology, url }) => ({ technology, url })),
    ),
  },
  plugins: [tailwindcss()],
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8000",
      "/health": "http://127.0.0.1:8000",
    },
  },
});
