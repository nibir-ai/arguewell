'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ThumbsUp, ThumbsDown, X, CheckCircle } from 'lucide-react'
import { useArgueWellStore } from '@/lib/store'
import type { NodeType, FeedbackType } from '@/lib/types'
import { NODE_TYPE_LABELS } from '@/lib/types'

interface Props {
  nodeId: string
  nodeType: NodeType
}

const NODE_TYPES: NodeType[] = ['CLAIM', 'PREMISE', 'EVIDENCE', 'WARRANT']

export function FeedbackWidget({ nodeId, nodeType }: Props) {
  const submitFeedback = useArgueWellStore((s) => s.submitFeedback)
  const [isOpen, setIsOpen] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [pendingType, setPendingType] = useState<FeedbackType | null>(null)
  const [correctedLabel, setCorrectedLabel] = useState<NodeType | undefined>(undefined)
  const [isLoading, setIsLoading] = useState(false)

  const openModal = (type: FeedbackType) => {
    setPendingType(type)
    setCorrectedLabel(undefined)
    setIsOpen(true)
  }

  const handleSubmit = async () => {
    if (!pendingType) return
    setIsLoading(true)
    try {
      await submitFeedback(nodeId, pendingType, correctedLabel)
      setIsSubmitted(true)
      setIsOpen(false)
    } finally {
      setIsLoading(false)
    }
  }

  if (isSubmitted) {
    return (
      <div className="flex items-center gap-1 text-[10px] font-mono" style={{ color: 'var(--accent-evidence)' }}>
        <CheckCircle className="w-3 h-3" />
        Thanks!
      </div>
    )
  }

  return (
    <>
      <div className="flex items-center gap-1">
        <span className="text-[10px] mr-1" style={{ color: 'var(--text-faint)' }}>
          Correct?
        </span>
        <button
          id={`feedback-correct-${nodeId}`}
          onClick={(e) => { e.stopPropagation(); openModal('CORRECT') }}
          className="p-1 rounded-md transition-colors hover:bg-green-900/20"
          title="Mark as correct"
        >
          <ThumbsUp className="w-3 h-3" style={{ color: 'var(--accent-evidence)' }} />
        </button>
        <button
          id={`feedback-incorrect-${nodeId}`}
          onClick={(e) => { e.stopPropagation(); openModal('INCORRECT') }}
          className="p-1 rounded-md transition-colors hover:bg-red-900/20"
          title="Mark as incorrect"
        >
          <ThumbsDown className="w-3 h-3" style={{ color: 'var(--accent-counter)' }} />
        </button>
      </div>

      {/* Modal */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.7)' }}
            onClick={() => setIsOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9 }}
              className="rounded-2xl border p-6 w-full max-w-sm"
              style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {pendingType === 'CORRECT' ? '✅ Mark as Correct' : '❌ Mark as Incorrect'}
                </h3>
                <button onClick={() => setIsOpen(false)}>
                  <X className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
                </button>
              </div>

              {pendingType === 'INCORRECT' && (
                <div className="mb-4">
                  <label
                    className="text-xs font-medium block mb-2"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    What should this be? (optional)
                  </label>
                  <p
                    className="text-xs mb-3"
                    style={{ color: 'var(--text-faint)' }}
                  >
                    Currently classified as:{' '}
                    <span style={{ color: 'var(--accent-claim)' }}>
                      {NODE_TYPE_LABELS[nodeType]}
                    </span>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {NODE_TYPES.map((t) => (
                      <button
                        key={t}
                        onClick={() => setCorrectedLabel(t === correctedLabel ? undefined : t)}
                        className="px-3 py-2 rounded-lg border text-xs font-medium transition-all"
                        style={{
                          background:
                            correctedLabel === t
                              ? 'var(--accent-claim-bg)'
                              : 'var(--bg-secondary)',
                          borderColor:
                            correctedLabel === t
                              ? 'var(--accent-claim-border)'
                              : 'var(--border)',
                          color:
                            correctedLabel === t
                              ? 'var(--accent-claim)'
                              : 'var(--text-secondary)',
                        }}
                      >
                        {NODE_TYPE_LABELS[t]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-2">
                <button
                  onClick={() => setIsOpen(false)}
                  className="flex-1 py-2 rounded-xl border text-xs transition-colors"
                  style={{
                    borderColor: 'var(--border)',
                    color: 'var(--text-muted)',
                    background: 'transparent',
                  }}
                >
                  Cancel
                </button>
                <button
                  id="feedback-submit-btn"
                  onClick={handleSubmit}
                  disabled={isLoading}
                  className="flex-1 py-2 rounded-xl text-xs font-semibold transition-all"
                  style={{
                    background: 'linear-gradient(135deg, var(--accent-claim), #3a7de8)',
                    color: 'white',
                    opacity: isLoading ? 0.7 : 1,
                  }}
                >
                  {isLoading ? 'Submitting...' : 'Submit Feedback'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
