import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5180, strictPort: false },
  build: {
    chunkSizeWarningLimit: 2600,
    rollupOptions: { input: { index: "index.html", horse: "horse.html" } },
  },
  test: { include: ["tests/unit/**/*.test.ts"] },
});
