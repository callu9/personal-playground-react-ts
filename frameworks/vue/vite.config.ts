import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

// Served by the root playground server at the same base path; see experiments/framework-tickets/server.ts.
export default defineConfig({
  root: path('./experiments/framework-tickets'),
  base: '/experiments/framework-tickets/vue/',
  plugins: [vue()],
  resolve: { alias: { '@shared': path('../../experiments/framework-tickets/shared') } },
  build: { outDir: path('./dist/framework-tickets'), emptyOutDir: true },
})
