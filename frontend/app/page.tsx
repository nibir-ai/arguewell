'use client'

import { motion } from 'framer-motion'
import { Navbar } from '@/components/ui/Navbar'
import { HeroText } from '@/components/input/HeroText'
import { ArgumentInput } from '@/components/input/ArgumentInput'
import { SampleCards } from '@/components/input/SampleCards'

export default function HomePage() {
  return (
    <div
      className="min-h-screen grid-bg noise-overlay"
      style={{ background: 'var(--bg-primary)' }}
    >
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-start">
          
          {/* Left: Hero */}
          <div className="lg:sticky lg:top-24">
            <HeroText />

            {/* Stats row */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
              className="mt-8 grid grid-cols-3 gap-4"
            >
              {[
                { value: '4', label: 'Arg. types', color: 'var(--accent-claim)' },
                { value: '3', label: 'Stance levels', color: 'var(--accent-premise)' },
                { value: '∞', label: 'Counter-args', color: 'var(--accent-counter)' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl p-4 border text-center"
                  style={{
                    background: 'var(--bg-card)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div
                    className="text-2xl font-bold mb-0.5"
                    style={{
                      fontFamily: 'var(--font-instrument-serif, serif)',
                      color: stat.color,
                    }}
                  >
                    {stat.value}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {stat.label}
                  </div>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Right: Input panel */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <div
              className="rounded-2xl border p-6"
              style={{
                background: 'var(--bg-secondary)',
                borderColor: 'var(--border)',
                boxShadow: 'var(--shadow-elevated)',
              }}
            >
              <div className="mb-5">
                <h2
                  className="text-lg font-semibold mb-1"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Analyze your argument
                </h2>
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  Paste any argumentative text — debate transcript, editorial, or essay.
                </p>
              </div>

              <ArgumentInput />
              <SampleCards />
            </div>

            {/* How it works */}
            <div className="mt-6 grid grid-cols-1 gap-3">
              {[
                {
                  step: '01',
                  title: 'Mine Structure',
                  desc: 'RoBERTa identifies Claims, Premises, Evidence, and Warrants',
                  color: 'var(--accent-claim)',
                },
                {
                  step: '02',
                  title: 'Score Strength',
                  desc: 'Regression head rates each component 0–10',
                  color: 'var(--accent-evidence)',
                },
                {
                  step: '03',
                  title: 'Generate Counters',
                  desc: 'Chain-of-thought reasoning produces structured rebuttals',
                  color: 'var(--accent-counter)',
                },
              ].map((item, i) => (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.9 + i * 0.1 }}
                  className="flex items-start gap-4 px-4 py-3 rounded-xl border"
                  style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
                >
                  <span
                    className="text-xs font-mono font-bold mt-0.5"
                    style={{ color: item.color }}
                  >
                    {item.step}
                  </span>
                  <div>
                    <p
                      className="text-sm font-medium mb-0.5"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {item.title}
                    </p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {item.desc}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  )
}
