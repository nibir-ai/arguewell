'use client'

import { motion, AnimatePresence } from 'framer-motion'
import type { AnalysisNode } from '@/lib/types'
import {
  NODE_TYPE_COLORS,
  NODE_TYPE_LABELS,
  STANCE_COLORS,
  strengthColor,
} from '@/lib/types'
import { FeedbackWidget } from './FeedbackWidget'

interface Props {
  nodes: AnalysisNode[]
  selectedNodeId: string | null
  onNodeClick: (id: string) => void
  analysisId: string
}

export function ArgumentSegmentList({ nodes, selectedNodeId, onNodeClick }: Props) {
  return (
    <div className="flex flex-col h-full">
      <div
        className="px-4 py-3 border-b flex items-center justify-between"
        style={{ borderColor: 'var(--border)' }}
      >
        <h3
          className="text-sm font-semibold"
          style={{ color: 'var(--text-primary)' }}
        >
          Argument Segments
        </h3>
        <span
          className="text-xs font-mono px-2 py-0.5 rounded-full border"
          style={{
            color: 'var(--text-muted)',
            borderColor: 'var(--border)',
            background: 'var(--bg-secondary)',
          }}
        >
          {nodes.length} nodes
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        <AnimatePresence>
          {nodes.map((node, i) => {
            const typeColor = NODE_TYPE_COLORS[node.type]
            const isSelected = node.id === selectedNodeId

            return (
              <motion.div
                key={node.id}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.07, duration: 0.3 }}
                onClick={() => onNodeClick(node.id)}
                className="relative rounded-xl border overflow-hidden cursor-pointer transition-all duration-200 group"
                style={{
                  background: isSelected ? `${typeColor}12` : 'var(--bg-card)',
                  borderColor: isSelected ? typeColor : 'var(--border)',
                  borderLeftWidth: '3px',
                  borderLeftColor: typeColor,
                  boxShadow: isSelected ? `0 0 12px ${typeColor}20` : 'none',
                }}
              >
                <div className="p-3">
                  {/* Header row */}
                  <div className="flex items-center gap-2 mb-2">
                    {/* Type badge */}
                    <span
                      className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full uppercase tracking-wider"
                      style={{
                        color: typeColor,
                        background: `${typeColor}18`,
                      }}
                    >
                      {NODE_TYPE_LABELS[node.type]}
                    </span>

                    {/* Stance pill */}
                    <span
                      className="text-[10px] font-mono px-1.5 py-0 rounded"
                      style={{
                        color: STANCE_COLORS[node.stance],
                        background: `${STANCE_COLORS[node.stance]}18`,
                      }}
                    >
                      {node.stance}
                    </span>

                    {/* Strength score */}
                    <span
                      className="ml-auto text-[10px] font-mono font-semibold"
                      style={{ color: strengthColor(node.strength_score) }}
                    >
                      {node.strength_score.toFixed(1)} / 10
                    </span>
                  </div>

                  {/* Text */}
                  <p
                    className="text-xs leading-relaxed line-clamp-3"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {node.text}
                  </p>

                  {/* Confidence bar */}
                  <div className="mt-2 flex items-center gap-2">
                    <div
                      className="flex-1 h-1 rounded-full overflow-hidden"
                      style={{ background: 'var(--border)' }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${node.confidence * 100}%`,
                          background: typeColor,
                        }}
                      />
                    </div>
                    <span
                      className="text-[10px] font-mono w-10 text-right"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {(node.confidence * 100).toFixed(0)}%
                    </span>
                  </div>

                  {/* Feedback */}
                  <div className="mt-2 flex justify-end">
                    <FeedbackWidget
                      nodeId={node.id}
                      nodeType={node.type}
                    />
                  </div>
                </div>
              </motion.div>
            )
          })}
        </AnimatePresence>

        {nodes.length === 0 && (
          <div
            className="text-center py-8 text-sm"
            style={{ color: 'var(--text-muted)' }}
          >
            No segments found
          </div>
        )}
      </div>
    </div>
  )
}
