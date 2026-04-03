'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Navbar } from '@/components/ui/Navbar'
import { useArgueWellStore } from '@/lib/store'
import { api } from '@/lib/api'
import type { AnalysisSummary } from '@/lib/types'
import { strengthColor } from '@/lib/types'
import { ArrowRight, Clock, Zap, Microscope, History as HistoryIcon } from 'lucide-react'

function StrengthBadge({ score }: { score: number }) {
  const color = strengthColor(score)
  return (
    <span
      className="text-xs font-mono font-bold px-2 py-0.5 rounded-full"
      style={{
        color,
        background: `${color}18`,
        border: `1px solid ${color}35`,
      }}
    >
      {score.toFixed(1)}
    </span>
  )
}

function SkeletonRow() {
  return (
    <div className="skeleton h-16 rounded-xl" />
  )
}

export default function HistoryPage() {
  const localHistory = useArgueWellStore((s) => s.analysisHistory)
  const [serverHistory, setServerHistory] = useState<AnalysisSummary[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.getHistory(30)
      .then(setServerHistory)
      .catch((e) => setError(e.message))
      .finally(() => setIsLoading(false))
  }, [])

  // Merge: server is authoritative, local fills gaps
  const merged: AnalysisSummary[] = serverHistory.length
    ? serverHistory
    : localHistory.map((h) => ({
        analysis_id: h.id,
        preview: h.preview,
        overall_strength: h.strength,
        mode: 'fast',
        created_at: h.timestamp,
      }))

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center gap-3 mb-2">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}
            >
              <HistoryIcon className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
            </div>
            <h1
              className="text-2xl"
              style={{
                fontFamily: 'var(--font-instrument-serif, serif)',
                color: 'var(--text-primary)',
              }}
            >
              Analysis History
            </h1>
          </div>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            {merged.length} past {merged.length === 1 ? 'analysis' : 'analyses'} stored
          </p>
        </motion.div>

        {/* Table */}
        <div
          className="rounded-2xl border overflow-hidden"
          style={{ borderColor: 'var(--border)' }}
        >
          {/* Table header */}
          <div
            className="grid grid-cols-[1fr_auto_auto_auto] gap-4 px-5 py-3 text-xs font-mono uppercase tracking-wider border-b"
            style={{
              background: 'var(--bg-secondary)',
              borderColor: 'var(--border)',
              color: 'var(--text-muted)',
            }}
          >
            <span>Input Preview</span>
            <span>Mode</span>
            <span>Strength</span>
            <span>Time</span>
          </div>

          {/* Rows */}
          <div
            className="divide-y"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
          >
            {isLoading ? (
              <div className="p-4 space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <SkeletonRow key={i} />
                ))}
              </div>
            ) : error && merged.length === 0 ? (
              <div className="p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                <p>Could not load history from server.</p>
                {localHistory.length === 0 && (
                  <p className="mt-1" style={{ color: 'var(--text-faint)' }}>
                    No local history found either.
                  </p>
                )}
              </div>
            ) : merged.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm mb-2" style={{ color: 'var(--text-muted)' }}>
                  No analyses yet
                </p>
                <Link
                  href="/"
                  className="text-sm font-medium"
                  style={{ color: 'var(--accent-claim)' }}
                >
                  Analyze your first argument →
                </Link>
              </div>
            ) : (
              merged.map((item, i) => (
                <motion.div
                  key={item.analysis_id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="grid grid-cols-[1fr_auto_auto_auto] gap-4 items-center px-5 py-4 transition-colors group"
                  style={{
                    borderColor: 'var(--border-subtle)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'var(--bg-card-hover)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent'
                  }}
                >
                  {/* Preview */}
                  <div className="min-w-0">
                    <p
                      className="text-sm truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {item.preview}
                    </p>
                    <p
                      className="text-xs font-mono mt-0.5"
                      style={{ color: 'var(--text-faint)' }}
                    >
                      {item.analysis_id.slice(0, 8)}...
                    </p>
                  </div>

                  {/* Mode */}
                  <div className="flex items-center">
                    <span
                      className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full border"
                      style={{
                        color: 'var(--text-muted)',
                        borderColor: 'var(--border)',
                        background: 'var(--bg-secondary)',
                      }}
                    >
                      {item.mode === 'fast' ? (
                        <Zap className="w-2.5 h-2.5" />
                      ) : (
                        <Microscope className="w-2.5 h-2.5" />
                      )}
                      {item.mode}
                    </span>
                  </div>

                  {/* Strength */}
                  <StrengthBadge score={item.overall_strength} />

                  {/* Timestamp + link */}
                  <div className="flex items-center gap-3">
                    <span
                      className="text-xs font-mono hidden sm:flex items-center gap-1"
                      style={{ color: 'var(--text-faint)' }}
                    >
                      <Clock className="w-3 h-3" />
                      {new Date(item.created_at).toLocaleDateString()}
                    </span>
                    <Link
                      href={`/analysis/${item.analysis_id}`}
                      id={`history-view-${item.analysis_id.slice(0, 8)}`}
                      className="flex items-center gap-1 text-xs font-medium transition-opacity opacity-0 group-hover:opacity-100"
                      style={{ color: 'var(--accent-claim)' }}
                    >
                      View
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>

        {/* CTA */}
        {merged.length > 0 && (
          <div className="mt-6 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-medium"
              style={{ color: 'var(--accent-claim)' }}
            >
              Analyze a new argument
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </main>
    </div>
  )
}
