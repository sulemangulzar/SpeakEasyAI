import { Link, useLocation } from 'react-router-dom'
import { AudioLines, History, Home } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Header() {
  const location = useLocation()

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B1020]/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#60A5FA] shadow-[0_0_16px_rgba(139,92,246,0.4)]">
            <AudioLines className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-semibold tracking-tight text-[#F8FAFC]">
            SpeakEasy <span className="text-[#A78BFA]">AI</span>
          </span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          <Link
            to="/"
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              location.pathname === '/'
                ? 'bg-white/10 text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/5'
            )}
          >
            <Home className="h-4 w-4" />
            <span>Home</span>
          </Link>
          <Link
            to="/history"
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              location.pathname === '/history'
                ? 'bg-white/10 text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/5'
            )}
          >
            <History className="h-4 w-4" />
            <span>History</span>
          </Link>
        </nav>
      </div>
    </header>
  )
}
