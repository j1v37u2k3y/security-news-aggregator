/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Test-only config. The production build uses vite.config.ts; tests do not need
// the GitHub Pages base path, and CSS is skipped so Tailwind/PostCSS stay out of
// the jsdom run (behaviour under test is driven by data-rm-* attributes, which
// we assert directly rather than through compiled styles).
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: false,
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
