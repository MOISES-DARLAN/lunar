import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import pacote from "./package.json" with { type: "json" };

export default defineConfig({
  define: { __VERSAO__: JSON.stringify(pacote.version) },
  plugins: [react()],
  build: { chunkSizeWarningLimit: 4000 },
  server: { port: 5182, strictPort: true, proxy: { "/api": { target: "http://127.0.0.1:5180", changeOrigin: false } } },
});
