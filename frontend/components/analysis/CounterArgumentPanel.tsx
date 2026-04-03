'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { CounterArgument, AnalysisNode } from '@/lib/types'
import { NODE_TYPE_LABELS, strengthColor } from '@/lib/types'
import { ChevronDown, ChevronUp, Swords } from 'lucide-react'

interface Props {
  selectedNode: AnalysisNode | null
  counter: CounterArgument | null
}

function StrengthComparison({
  original,
  counter,
}: {
  original: number
  counter: number
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {[
        { label: 'Original', score: original, isCounter: false },
        { label: 'Counter', score: counter, isCounter: true },
      ].map(({ label, score, isCounter }) => (
        <div
          key={label}
          className="rounded-xl p-3 border text-center"
          style={{
            background: isCounter ? 'rgba(232, 76, 61, 0.06)' : 'var(--bg-secondary)',
            borderColor: isCounter ? 'rgba(232, 76, 61, 0.2)' : 'var(--border)',
          }}
        >
          <div
            className="text-[10px] font-mono mb-2 uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            {label} strength
          </div>

          {/* Arc gauge */}
          <div className="relative w-16 h-8 mx-auto mb-1">
            <svg viewBox="0 0 64 32" className="w-full h-full overflow-visible">
              {/* Track */}
              <path
                d="M 4 32 A 28 28 0 0 1 60 32"
                fill="none"
                stroke="var(--border)"
                strokeWidth="5"
                strokeLinecap="round"
              />
              {/* Fill */}
              <path
                d="M 4 32 A 28 28 0 0 1 60 32"
                fill="none"
                stroke={strengthColor(score)}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={`${(score / 10) * 88} 88`}
              />
            </svg>
          </div>

          <div
            className="text-xl font-bold"
            style={{
              fontFamily: 'var(--font-instrument-serif, serif)',
              color: strengthColor(score),
            }}
          >
            {score.toFixed(1)}
          </div>
          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
            out of 10
          </div>
        </div>
      ))}
    </div>
  )
}

export function CounterArgumentPanel({ selectedNode, counter }: Props) {
  const [isChainOpen, setIsChainOpen] = useState(true)

  if (!selectedNode || !counter) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-6">
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center mb-4"
          style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}
        >
          <Swords className="w-5 h-5" style={{ color: 'var(--text-faint)' }} />
        </div>
        <p className="text-sm font-medium mb-1" style={{ color: 'var(--text-muted)' }}>
          Select a node
        </p>
        <p className="text-xs" style={{ color: 'var(--text-faint)' }}>
          Click any argument segment to see its counter-argument
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      {/* Header */}
      <div
        className="px-4 py-3 border-b"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2">
          <span
            className="text-xs font-mono font-bold px-2 py-0.5 rounded-full"
            style={{
              color: 'var(--accent-counter)',
              background: 'var(--accent-counter-bg)',
            }}
          >
            ↺ Counter to {NODE_TYPE_LABELS[selectedNode.type]}
          </span>
        </div>
      </div>

      <div className="flex-1 p-4 space-y-4">
        {/* Counter text */}
        <motion.div
          key={counter.target_node_id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl p-4 border"
          style={{
            background: 'var(--accent-counter-bg)',
            borderColor: 'var(--accent-counter-border)',
          }}
        >
          <p
            className="text-base leading-relaxed italic"
            style={{
              fontFamily: 'var(--font-instrument-serif, Instrument Serif, serif)',
              color: 'var(--text-primary)',
            }}
          >
            &ldquo;{counter.counter_text}&rdquo;
          </p>
        </motion.div>

        {/* Reasoning chain */}
        <div
          className="rounded-xl border overflow-hidden"
          style={{ borderColor: 'var(--border)' }}
        >
          <button
            onClick={() => setIsChainOpen((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium transition-colors"
            style={{
              background: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
            }}
          >
            <span>Reasoning Chain</span>
            {isChainOpen ? (
              <ChevronUp className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
            ) : (
              <ChevronDown className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
            )}
          </button>

          <AnimatePresence>
            {isChainOpen && (
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: 'auto' }}
                exit={{ height: 0 }}
                className="overflow-hidden"
              >
                <div className="p-4 space-y-3">
                  {counter.reasoning_chain.map((step, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="flex gap-3"
                    >
                      {/* Step connector */}
                      <div className="flex flex-col items-center">
                        <div
                          className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono font-bold flex-shrink-0"
                          style={{
                            background: 'rgba(232, 76, 61, 0.15)',
                            color: 'var(--accent-counter)',
                            border: '1px solid rgba(232, 76, 61, 0.3)',
                          }}
                        >
                          {i + 1}
                        </div>
                        {i < counter.reasoning_chain.length - 1 && (
                          <div
                            className="w-px flex-1 mt-1"
                            style={{
                              minHeight: '16px',
                              background: 'var(--border)',
                            }}
                          />
                        )}
                      </div>
                      <p
                        className="text-xs leading-relaxed pt-0.5"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {step}
                      </p>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Strength comparison */}
        <StrengthComparison
          original={selectedNode.strength_score}
          counter={counter.strength_score}
        />
      </div>
    </div>
  )
}
