import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Die Content-Security-Policy in nginx.conf erlaubt keine data:-Adressen für Schriften und das AudioWorklet.
  build: { assetsInlineLimit: 0 },
  server: {
    port: 8080,
    strictPort: true,
    proxy: { "/api/v1": "http://127.0.0.1:8081" },
  },
});
