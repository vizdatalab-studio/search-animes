import { defineConfig } from "vitest/config";
export default defineConfig({
  test: { include: ["shared/**/*.test.ts", "scripts/**/*.test.ts", "app/src/**/*.test.ts", "worker/src/**/*.test.ts"], environment: "node" },
});
