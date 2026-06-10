import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@shared": resolve(__dirname, "src/shared"),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/client/test-setup.ts"],
    include: ["src/client/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["src/client/**/*.{ts,tsx}"],
      exclude: ["src/client/**/*.test.{ts,tsx}", "src/client/test-setup.ts", "src/client/main.tsx"],
    },
  },
});
