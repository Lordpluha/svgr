import { defineConfig } from 'vitest/config'

export default defineConfig({
  // The tests run real builds. The first one of a Vite version took nine seconds on a Windows runner.
  test: { testTimeout: 60_000 },
})
