import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Chrome extension build: relative asset paths for chrome-extension://<id>/index.html.
export default defineConfig({
  base: "./",
  publicDir: "extension/public",
  plugins: [react(), tailwindcss()],
  build: {
    outDir: "dist-extension",
    emptyOutDir: true,
    rollupOptions: {
      input: "index.html",
    },
  },
});
