import { defineConfig } from "vite";

export default defineConfig({
  base: "/catlock/",
  build: {
    target: "es2020",
    sourcemap: false
  },
  optimizeDeps: {
    esbuildOptions: {
      target: "es2020",
      supported: { bigint: true }
    }
  }
});
