import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  plugins: [react()],
  root: resolve(import.meta.dirname, "src"),
  publicDir: resolve(import.meta.dirname, "../../web/public"),
  server: {
    host: "127.0.0.1",
    port: 1500,
    strictPort: true,
    fs: { allow: [resolve(import.meta.dirname, "../..")] },
  },
  preview: { host: "127.0.0.1", port: 1501, strictPort: true },
});