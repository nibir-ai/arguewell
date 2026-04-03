'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const PHRASES = [
  { text: 'Your argument has a flaw.', sub: 'Claim identified.' },
  { text: 'Counter: Evidence insufficient.', sub: 'Premise rejected.' },
  { text: 'This warrant doesn\'t hold.', sub: 'Logical gap detected.' },
  { text: 'Correlation ≠ causation.', sub: 'Fallacy flagged.' },
  { text: 'The evidence contradicts itself.', sub: 'Analysis complete.' },
  { text: 'Your premise is unverified.', sub: 'Strength: 3.2 / 10' },
]

export function HeroText() {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setIndex((i) => (i + 1) % PHRASES.length)
    }, 3200)
    return () => clearInterval(interval)
  }, [])

  const current = PHRASES[index]

  return (
    <div className="flex flex-col gap-6">
      {/* Badge */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="inline-flex items-center gap-2 w-fit"
      >
        <span
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono border"
          style={{
            background: 'rgba(79, 142, 247, 0.08)',
            borderColor: 'rgba(79, 142, 247, 0.25)',
            color: '#4f8ef7',
          }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ background: '#4f8ef7', animation: 'pulse-glow 2s infinite' }}
          />
          NLP Research Demo
        </span>
      </motion.div>

      {/* Main headline */}
      <motion.h1
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35 }}
        className="text-5xl xl:text-6xl leading-tight"
        style={{
          fontFamily: 'var(--font-instrument-serif, Instrument Serif, Georgia, serif)',
          color: 'var(--text-primary)',
        }}
      >
        Mine arguments.
        <br />
        <em style={{ color: 'var(--accent-counter)' }}>Counter</em> them.
      </motion.h1>

      {/* Animated cycling phrase */}
      <div
        className="rounded-xl p-4 border min-h-[80px] flex flex-col justify-center"
        style={{
          background: 'var(--bg-card)',
          borderColor: 'var(--border)',
        }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35 }}
          >
            <p
              className="text-lg italic mb-1"
              style={{
                fontFamily: 'var(--font-instrument-serif, serif)',
                color: 'var(--text-primary)',
              }}
            >
              &ldquo;{current.text}&rdquo;
            </p>
            <p
              className="text-xs font-mono"
              style={{ color: 'var(--accent-claim)' }}
            >
              → {current.sub}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Feature pills */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="flex flex-wrap gap-2"
      >
        {[
          { label: 'Claims', color: 'var(--accent-claim)' },
          { label: 'Premises', color: 'var(--accent-premise)' },
          { label: 'Evidence', color: 'var(--accent-evidence)' },
          { label: 'Warrants', color: 'var(--accent-warrant)' },
          { label: 'Counter-args', color: 'var(--accent-counter)' },
        ].map((item) => (
          <span
            key={item.label}
            className="px-2.5 py-1 rounded-full text-xs font-medium border"
            style={{
              color: item.color,
              background: `${item.color}14`,
              borderColor: `${item.color}30`,
            }}
          >
            {item.label}
          </span>
        ))}
      </motion.div>

      {/* Description */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
        className="text-sm leading-relaxed max-w-md"
        style={{ color: 'var(--text-muted)' }}
      >
        ArgueWell uses a fine-tuned RoBERTa model to identify argument structure,
        then generates structured counter-arguments with chain-of-thought reasoning.
        Built for debate students, researchers, and fact-checkers.
      </motion.p>
    </div>
  )
}
