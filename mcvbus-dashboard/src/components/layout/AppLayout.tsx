/**
 * AppLayout (AppShell) — the authenticated app shell.
 * Sidebar (240 px) + TopBar + scrollable main + <Outlet>.
 * SignalRProvider wraps the entire shell so all pages can subscribe to events.
 */
import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { SignalRProvider } from '@/components/shared/SignalRProvider'
import { NavigationProgress } from '@/components/shared/NavigationProgress'
import { cn } from '@/lib/utils'

export default function AppLayout() {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  return (
    <SignalRProvider>
      <NavigationProgress />
      <div className="flex h-screen w-full overflow-hidden bg-background">
        {/* Desktop sidebar */}
        <div className="hidden md:flex md:shrink-0">
          <Sidebar />
        </div>

        {/* Mobile sidebar overlay */}
        {mobileSidebarOpen && (
          <>
            <div
              className="fixed inset-0 z-30 bg-background/60 backdrop-blur-sm md:hidden"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <div
              className={cn(
                'fixed inset-y-0 left-0 z-40 md:hidden',
              )}
            >
              <Sidebar />
            </div>
          </>
        )}

        {/* Main content area */}
        <div className="flex flex-1 flex-col overflow-hidden">
          <TopBar onMobileMenuToggle={() => setMobileSidebarOpen((v) => !v)} />
          <main className="flex-1 overflow-y-auto p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </SignalRProvider>
  )
}
