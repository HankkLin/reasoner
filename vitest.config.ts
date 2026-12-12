import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    fileParallelism: false,
    allowOnly: false,
    testTimeout: 45_000,
    hookTimeout: 45_000
  }
});
