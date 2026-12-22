import { fileURLToPath } from 'node:url'
import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defaultClientConditions, defineConfig } from 'vite'
import { jonbeoMsw } from './experiments/jonbeo-msw/server.ts'
import { dashboardRefresh } from './experiments/dashboard-refresh/server.ts'
import { jobStatus } from './experiments/job-status/server.ts'
import { frameworkTickets } from './experiments/framework-tickets/server.ts'

const input = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwind(), dashboardRefresh(mode === 'test'), jobStatus(mode === 'test'), jonbeoMsw(), frameworkTickets()],
  // Workspace packages are read from src through this condition, so they need no build before dev, tsc or the root build.
  resolve: { alias: { '@': input('./experiments/brand-theme/shadcn') }, conditions: ['playground-source', ...defaultClientConditions] },
  optimizeDeps: { entries: ['index.html', 'experiments/**/index.html'] },
  build: {
    manifest: true,
    rolldownOptions: {
      input: {
        home: input('./index.html'),
        'brand-style-runtime': input('./experiments/brand-theme/index.html'),
        'jonbeo-msw': input('./experiments/jonbeo-msw/index.html'),
        'state-subscription': input('./experiments/state-subscription/index.html'),
        'jonbeo-msw-worker': input('./experiments/jonbeo-msw/worker/index.html'),
        'dashboard-refresh': input('./experiments/dashboard-refresh/index.html'),
        'job-status': input('./experiments/job-status/index.html'),
        'css-modules': input('./experiments/brand-theme/css-modules/index.html'),
        'styled-components': input('./experiments/brand-theme/styled-components/index.html'),
        'styled-css-variables': input('./experiments/brand-theme/styled-css-variables/index.html'),
        'tailwind': input('./experiments/brand-theme/tailwind/index.html'),
        'shadcn': input('./experiments/brand-theme/shadcn/index.html'),
        'chart-loading': input('./experiments/chart-loading/index.html'),
        'chart-eager': input('./experiments/chart-loading/eager/index.html'),
        'chart-split': input('./experiments/chart-loading/split/index.html'),
        'chart-observer': input('./experiments/chart-loading/observer/index.html'),
        'chart-idle': input('./experiments/chart-loading/idle/index.html'),
        'framework-tickets': input('./experiments/framework-tickets/index.html'),
        'framework-tickets-react': input('./experiments/framework-tickets/react/index.html'),
        'design-system-packages': input('./experiments/design-system-packages/index.html'),
      },
    },
  },
}))
