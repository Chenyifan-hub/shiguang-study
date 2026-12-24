import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
export default defineConfig({
  plugins: [vue()],
  esbuild: { jsx: 'automatic' },
  server: { proxy: { '/api': 'http://127.0.0.1:4317' } },
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{vue,tsx,ts}', 'server/core.ts', 'model.ts'],
      exclude: ['src/main.ts'],
      thresholds: { lines: 50, statements: 50, functions: 50, branches: 50 },
    },
  },
})
