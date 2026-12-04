import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import '../shared/tickets.css'

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, staleTime: Infinity } } })

const root = document.getElementById('root')
if (!root) throw new Error('Missing ticket app mount')
createRoot(root).render(<QueryClientProvider client={queryClient}><App /></QueryClientProvider>)
