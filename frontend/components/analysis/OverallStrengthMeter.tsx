'use client'

import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { strengthColor } from '@/lib/types'
import { Clock, Cpu } from 'lucide-react'

interface Props {
  score: number
  processingTimeMs: number
  nodeCount: number
}

function getStrengthLabel(score: number): string {
  if (score <= 2) return 'Very Weak'
  if (score <= 4) return 'Weak'
  if (score <= 6) return 'Moderate'
  if (score <= 8) return 'Strong'
  return 'Very Strong'
}

export function OverallStrengthMeter({ score, processingTimeMs, nodeCount }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const color = strengthColor(score)
  const label = getStrengthLabel(score)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = canvas.width
    const H = canvas.height
    const cx = W / 2
    const cy = H * 0.85
    const radius = W * 0.38
    const startAngle = Math.PI
    const endAngle = 2 * Math.PI

    ctx.clearRect(0, 0, W, H)

    // Track arc
    ctx.beginPath()
    ctx.arc(cx, cy, radius, startAngle, endAngle)
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'
    ctx.lineWidth = 14
    ctx.lineCap = 'round'
    ctx.stroke()

    // Fill arc — animate from 0 to score
    const fillAngle = startAngle + (score / 10) * Math.PI

    // Gradient
    const grad = ctx.createLinearGradient(cx - radius, cy, cx + radius, cy)
    if (score <= 3.5) {
      grad.addColorStop(0, '#e84c3d')
      grad.addColorStop(1, '#ff7c6e')
    } else if (score <= 6.5) {
      grad.addColorStop(0, '#e84c3d')
      grad.addColorStop(0.5, '#e8a23c')
      grad.addColorStop(1, '#f0c060')
    } else {
      grad.addColorStop(0, '#e8a23c')
      grad.addColorStop(1, '#2eb87e')
    }

    ctx.beginPath()
    ctx.arc(cx, cy, radius, startAngle, fillAngle)
    ctx.strokeStyle = grad
    ctx.lineWidth = 14
    ctx.lineCap = 'round'
    ctx.stroke()

    // Glow dot at tip
    ctx.beginPath()
    ctx.arc(
      cx + radius * Math.cos(fillAngle),
      cy + radius * Math.sin(fillAngle),
      7,
      0,
      2 * Math.PI,
    )
    ctx.fillStyle = color
    ctx.shadowColor = color
    ctx.shadowBlur = 12
    ctx.fill()
    ctx.shadowBlur = 0
  }, [score, color])

  return (
    <div
      className="rounded-2xl border p-5"
      style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Argument Strength
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Weighted composite score
          </p>
        </div>

        {/* Meta pills */}
        <div className="flex items-center gap-2">
          <span
            className="flex items-center gap-1 text-xs font-mono px-2 py-1 rounded-lg border"
            style={{
              color: 'var(--text-muted)',
              borderColor: 'var(--border)',
              background: 'var(--bg-secondary)',
            }}
          >
            <Clock className="w-3 h-3" />
            {processingTimeMs < 1000
              ? `${processingTimeMs}ms`
              : `${(processingTimeMs / 1000).toFixed(1)}s`}
          </span>
          <span
            className="flex items-center gap-1 text-xs font-mono px-2 py-1 rounded-lg border"
            style={{
              color: 'var(--text-muted)',
              borderColor: 'var(--border)',
              background: 'var(--bg-secondary)',
            }}
          >
            <Cpu className="w-3 h-3" />
            {nodeCount} nodes
          </span>
        </div>
      </div>

      <div className="flex items-end gap-6">
        {/* Canvas gauge */}
        <div className="relative w-40 flex-shrink-0 mx-auto">
          <canvas ref={canvasRef} width={160} height={100} className="w-full" />
          <div className="absolute inset-x-0 bottom-0 text-center">
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', delay: 0.2 }}
              className="text-3xl font-bold"
              style={{
                fontFamily: 'var(--font-instrument-serif, serif)',
                color,
              }}
            >
              {score.toFixed(1)}
            </motion.div>
            <div className="text-xs font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
              / 10
            </div>
          </div>
        </div>

        {/* Right side info */}
        <div className="flex-1 space-y-2">
          <div>
            <span
              className="text-lg font-semibold"
              style={{
                fontFamily: 'var(--font-instrument-serif, serif)',
                color,
              }}
            >
              {label}
            </span>
          </div>

          {/* Scale legend */}
          <div className="flex items-center gap-1">
            {[0, 2, 4, 6, 8, 10].map((v, i, arr) => {
              if (i === arr.length - 1) return null
              return (
                <div key={v} className="flex-1 flex items-center gap-0.5">
                  <div
                    className="h-1 flex-1 rounded-full"
                    style={{
                      background:
                        v < 4 ? '#e84c3d' : v < 7 ? '#e8a23c' : '#2eb87e',
                      opacity: score >= v ? 1 : 0.2,
                    }}
                  />
                </div>
              )
            })}
          </div>
          <div className="flex justify-between">
            {['0', '2', '4', '6', '8', '10'].map((v) => (
              <span
                key={v}
                className="text-[10px] font-mono"
                style={{ color: 'var(--text-faint)' }}
              >
                {v}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
