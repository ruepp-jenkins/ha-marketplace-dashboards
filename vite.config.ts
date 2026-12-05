import { defineConfig } from "vitest/config";

export default defineConfig({
  build: {
    lib: {
      entry: "src/index.ts",
      formats: ["es"],
      fileName: () => "ruepp-dashboards.js",
    },
    target: "es2022",
    sourcemap: false,
  },
  test: {
    environment: "happy-dom",
  },
});
