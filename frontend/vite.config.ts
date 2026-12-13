import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const API_ORIGIN = "http://127.0.0.1:8000";
const previewHost = process.env.SANDBOX_PREVIEW_HOST;
if (previewHost && !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(previewHost)) {
  throw new Error("SANDBOX_PREVIEW_HOST must be an exact DNS hostname.");
}

const dependencySourcemaps: Plugin = {
  name: "komuta-no-dependency-sourcemaps",
  apply: "serve",
  enforce: "post",
  transform(code, id) {
    if (id.includes("/node_modules/")) return { code, map: { mappings: "" } };
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), dependencySourcemaps],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
    allowedHosts: previewHost ? [previewHost] : [],
    cors: false,
    proxy: { "/api": { target: API_ORIGIN, changeOrigin: false } },
    fs: { strict: true },
  },
});
