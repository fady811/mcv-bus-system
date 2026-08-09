import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { Toaster } from '@/components/ui/sonner'
import { queryClient } from '@/lib/queryClient'
import { AppRouter } from '@/router'

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppRouter />
      {/* Toast notifications — success/error feedback throughout the app */}
      <Toaster position="bottom-right" richColors />
      {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  )
}
