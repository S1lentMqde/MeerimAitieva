import path from "node:path";
import { defineConfig } from "vitest/config";

// Букву диска приводим к верхнему регистру (см. scripts/vitest.mjs — там же нормализуется рабочая папка).
const root = import.meta.dirname.replace(/^[a-z]:/, (drive) => drive.toUpperCase());

export default defineConfig({
  root,
  resolve: {
    alias: {
      "@": path.resolve(root, "src"),
      // server-only выбрасывает ошибку вне React Server Components — в тестах заменяем пустышкой
      "server-only": path.resolve(root, "tests/stubs/server-only.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
