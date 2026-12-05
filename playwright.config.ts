import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  use: { baseURL: 'http://127.0.0.1:4173', channel: 'chrome' },
  webServer: {
    // The Vue and Angular candidates are served from their own build output.
    command: 'npm run build:frameworks && npm run dev -- --host 127.0.0.1 --port 4173 --strictPort --mode test',
    timeout: 180_000,
    url: 'http://127.0.0.1:4173',
    env: { VITE_DEFAULT_BRAND: 'signal' },
  },
})
