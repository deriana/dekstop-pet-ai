import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Share the same public/ directory (cubism core & Live2D model) with live2d-ai-companion
  publicDir: path.resolve(__dirname, "../live2d-ai-companion/public"),
  server: {
    port: 5173,
    strictPort: true,
  },
});
