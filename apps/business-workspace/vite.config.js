import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

const API_PORT = Number(process.env.API_PORT || 4000);

export default defineConfig({
  plugins: [react()],
  root: resolve(import.meta.dirname, "src"),
  publicDir: resolve(import.meta.dirname, "../../web/public"),
  server: {
    host: "127.0.0.1",
    port: 2700,
    strictPort: true,
    fs: { allow: [resolve(import.meta.dirname, "../..")] },
    proxy: {
      "/api": {
        target: `http://127.0.0.1:${API_PORT}`,
        changeOrigin: true,
      },
    },
  },
});
