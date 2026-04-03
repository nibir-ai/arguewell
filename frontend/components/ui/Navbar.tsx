'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion } from 'framer-motion'
import { Sun, Moon, Brain } from 'lucide-react'
import { useArgueWellStore } from '@/lib/store'

export function Navbar() {
  const pathname = usePathname()
  const toggleTheme = useArgueWellStore((s) => s.toggleTheme)
  const theme = useArgueWellStore((s) => s.theme)

  const links = [
    { href: '/', label: 'Analyze', id: 'nav-analyze' },
    { href: '/history', label: 'History', id: 'nav-history' },
  ]

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="sticky top-0 z-50 border-b"
      style={{
        background: 'rgba(10, 10, 15, 0.85)',
        backdropFilter: 'blur(20px)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        {/* Logo */}
        <Link
          href="/"
          id="nav-logo"
          className="flex items-center gap-2.5 hover:opacity-80 transition-opacity"
        >
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, var(--accent-claim), var(--accent-counter))' }}
          >
            <Brain className="w-4 h-4 text-white" />
          </div>
          <span
            className="text-lg font-semibold tracking-tight"
            style={{
              fontFamily: 'var(--font-instrument-serif, Instrument Serif, Georgia, serif)',
              color: 'var(--text-primary)',
            }}
          >
            ArgueWell
          </span>
        </Link>

        {/* Nav links */}
        <nav className="flex items-center gap-1">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              id={link.id}
              className="relative px-3 py-1.5 text-sm rounded-lg transition-colors duration-200"
              style={{
                color: pathname === link.href ? 'var(--text-primary)' : 'var(--text-muted)',
                background: pathname === link.href ? 'var(--bg-elevated)' : 'transparent',
              }}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-2">
          <button
            id="theme-toggle"
            onClick={toggleTheme}
            className="w-8 h-8 rounded-lg flex items-center justify-center border transition-all duration-200"
            style={{
              background: 'var(--bg-card)',
              borderColor: 'var(--border)',
              color: 'var(--text-muted)',
            }}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </motion.header>
  )
}
