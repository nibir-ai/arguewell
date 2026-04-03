'use client'

import { useRef, useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { useArgueWellStore } from '@/lib/store'
import { Zap, Microscope, ArrowRight, Loader2, AlertCircle } from 'lucide-react'

const MIN_CHARS = 50
const MAX_CHARS = 5000

function estimateSegments(text: string): number {
  if (!text) return 0
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 20)
  return Math.max(1, Math.min(sentences.length, 12))
}

export function ArgumentInput() {
  const router = useRouter()
  const {
    inputText,
    analysisMode,
    isLoading,
    error,
    setInputText,
    setMode,
    analyzeText,
    clearError,
  } = useArgueWellStore()

  const [isFocused, setIsFocused] = useState(false)
  const [isShaking, setIsShaking] = useState(false)
  const [justPasted, setJustPasted] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const charCount = inputText.length
  const segmentEstimate = estimateSegments(inputText)
  const isValid = charCount >= MIN_CHARS && charCount <= MAX_CHARS
  const charPercentage = Math.min((charCount / MAX_CHARS) * 100, 100)

  // Shake on error
  useEffect(() => {
    if (error) {
      setIsShaking(true)
      setTimeout(() => setIsShaking(false), 600)
    }
  }, [error])

  const handlePaste = () => {
    setJustPasted(true)
    setTimeout(() => setJustPasted(false), 3000)
  }

  const handleAnalyze = async () => {
    if (!isValid || isLoading) return
    const analysisId = await analyzeText()
    if (analysisId) {
      router.push(`/analysis/${analysisId}`)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      handleAnalyze()
    }
  }

  const charColor =
    charCount > MAX_CHARS
      ? 'var(--accent-counter)'
      : charCount >= MIN_CHARS
        ? 'var(--accent-evidence)'
        : 'var(--text-muted)'

  return (
    <div className="flex flex-col gap-4">
      {/* Mode Toggle */}
      <div className="flex items-center gap-2">
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Mode:
        </span>
        <div
          className="flex rounded-lg p-0.5 border"
          style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)' }}
        >
          {[
            { id: 'fast', label: 'Fast', icon: <Zap className="w-3 h-3" /> },
            { id: 'thorough', label: 'Thorough', icon: <Microscope className="w-3 h-3" /> },
          ].map((mode) => (
            <button
              key={mode.id}
              id={`mode-${mode.id}`}
              onClick={() => setMode(mode.id as 'fast' | 'thorough')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-200"
              style={{
                background: analysisMode === mode.id ? 'var(--bg-card)' : 'transparent',
                color: analysisMode === mode.id ? 'var(--text-primary)' : 'var(--text-muted)',
                boxShadow: analysisMode === mode.id ? '0 1px 3px rgba(0,0,0,0.3)' : 'none',
              }}
            >
              {mode.icon}
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Textarea */}
      <motion.div
        animate={isShaking ? { x: [-8, 8, -6, 6, -4, 4, 0] } : { x: 0 }}
        transition={{ duration: 0.5 }}
        className="relative"
      >
        <div
          className="relative rounded-xl border transition-all duration-200 overflow-hidden"
          style={{
            borderColor: error
              ? 'var(--accent-counter)'
              : isFocused
                ? 'var(--accent-claim)'
                : 'var(--border)',
            background: 'var(--bg-card)',
            boxShadow: isFocused
              ? '0 0 0 2px rgba(79, 142, 247, 0.12)'
              : error
                ? '0 0 0 2px rgba(232, 76, 61, 0.12)'
                : 'none',
          }}
        >
          <textarea
            ref={textareaRef}
            id="argument-input"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onPaste={handlePaste}
            onKeyDown={handleKeyDown}
            placeholder="Paste or type an argumentative text here...&#10;&#10;Try a debate transcript, opinion article, or essay. Minimum 50 characters."
            className="w-full resize-none p-4 text-sm leading-relaxed outline-none"
            style={{
              background: 'transparent',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-dm-sans, DM Sans, sans-serif)',
              minHeight: '180px',
              maxHeight: '280px',
            }}
          />

          {/* Bottom bar */}
          <div
            className="flex items-center justify-between px-4 py-2 border-t"
            style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-secondary)' }}
          >
            {/* Paste detection hint */}
            <AnimatePresence>
              {justPasted && segmentEstimate > 0 && (
                <motion.span
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className="text-xs font-mono"
                  style={{ color: 'var(--accent-claim)' }}
                >
                  ~{segmentEstimate} argument segments detected
                </motion.span>
              )}
              {!justPasted && (
                <span className="text-xs" style={{ color: 'var(--text-faint)' }}>
                  Ctrl+Enter to analyze
                </span>
              )}
            </AnimatePresence>

            {/* Char counter */}
            <span className="text-xs font-mono" style={{ color: charColor }}>
              {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Progress bar */}
        <div
          className="mt-1 h-0.5 rounded-full overflow-hidden"
          style={{ background: 'var(--border-subtle)' }}
        >
          <motion.div
            className="h-full rounded-full"
            style={{
              background:
                charCount > MAX_CHARS
                  ? 'var(--accent-counter)'
                  : charCount >= MIN_CHARS
                    ? 'var(--accent-evidence)'
                    : 'var(--border-bright)',
            }}
            animate={{ width: `${charPercentage}%` }}
            transition={{ duration: 0.2 }}
          />
        </div>
      </motion.div>

      {/* Error message */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 px-3 py-2 rounded-lg border text-sm"
            style={{
              background: 'var(--accent-counter-bg)',
              borderColor: 'var(--accent-counter-border)',
              color: 'var(--accent-counter)',
            }}
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
            <button
              onClick={clearError}
              className="ml-auto text-xs opacity-60 hover:opacity-100 transition-opacity"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Analyze Button */}
      <motion.button
        id="analyze-button"
        onClick={handleAnalyze}
        disabled={!isValid || isLoading}
        className="relative flex items-center justify-center gap-2 py-3 px-6 rounded-xl font-semibold text-sm overflow-hidden transition-all duration-200"
        style={{
          background: isValid
            ? 'linear-gradient(135deg, var(--accent-claim), #3a7de8)'
            : 'var(--bg-elevated)',
          color: isValid ? '#fff' : 'var(--text-muted)',
          cursor: !isValid || isLoading ? 'not-allowed' : 'pointer',
          opacity: !isValid ? 0.6 : 1,
        }}
        whileHover={isValid && !isLoading ? { scale: 1.01 } : {}}
        whileTap={isValid && !isLoading ? { scale: 0.99 } : {}}
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Analyzing argument structure...
          </>
        ) : (
          <>
            Analyze Argument
            <ArrowRight className="w-4 h-4" />
          </>
        )}

        {/* Shimmer */}
        {isValid && !isLoading && (
          <motion.div
            className="absolute inset-0 opacity-0 hover:opacity-100"
            style={{
              background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent)',
            }}
            animate={{ x: ['-100%', '200%'] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
          />
        )}
      </motion.button>
    </div>
  )
}
