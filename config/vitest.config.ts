import { defineConfig } from "vitest/config";

export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  test: {
    environment: "node",
    pool: "threads",
    isolate: false,
    include: ["src/**/*.test.{ts,tsx}"],
    exclude: ["**/node_modules/**", "**/lib/**"],
    server: {
      deps: {
        inline: [/^@automovie\//, /^automovie$/],
      },
    },
    testTimeout: 120_000,
  },
});
