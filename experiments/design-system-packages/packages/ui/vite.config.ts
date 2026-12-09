import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// DS_BUNDLE_REACT=1 is the defect probe: React is bundled into the package instead of left to the consumer.
const bundleReact = process.env.DS_BUNDLE_REACT === '1'

export default defineConfig({
  plugins: [react()],
  define: bundleReact ? { 'process.env.NODE_ENV': '"production"' } : undefined,
  build: {
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: 'index' },
    rolldownOptions: { external: bundleReact ? [] : ['react', 'react/jsx-runtime'] },
  },
})
