import react from '@vitejs/plugin-react'
import { defaultClientConditions, defineConfig } from 'vite'

// DS_RESOLVE=source reads the package's src through its custom export condition; otherwise the built dist is used.
const conditions = process.env.DS_RESOLVE === 'source' ? ['playground-source', ...defaultClientConditions] : undefined

export default defineConfig({ plugins: [react()], resolve: { conditions } })
