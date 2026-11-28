import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Relative base so the built site works whether it is served from a custom
  // domain root or a GitHub Pages project subpath.
  base: "./",
  plugins: [react()],
  server: {
    port: 5173,
  },
});
