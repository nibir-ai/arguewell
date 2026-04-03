'use client'

import { useEffect, useCallback } from 'react'
import { useArgueWellStore } from '@/lib/store'
import { api } from '@/lib/api'
import { Navbar } from '@/components/ui/Navbar'
import { ArgumentGraph } from '@/components/analysis/ArgumentGraph'
import { ArgumentSegmentList } from '@/components/analysis/ArgumentSegmentList'
import { CounterArgumentPanel } from '@/components/analysis/CounterArgumentPanel'
import { OverallStrengthMeter } from '@/components/analysis/OverallStrengthMeter'
import { motion } from 'framer-motion'
import { ArrowLeft, AlertCircle } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import type { AnalysisResult } from '@/lib/types'

function SkeletonPanel({ height = '400px' }: { height?: string }) {
  return (
    <div
      className="skeleton rounded-2xl border"
      style={{ height, borderColor: 'var(--border)' }}
    />
  )
}

export default function AnalysisPage({
  params,
}: {
  params: { id: string }
}) {
  const { id } = params

  const {
    currentAnalysis,
    selectedNodeId,
    selectNode,
    setCurrentAnalysis,
  } = useArgueWellStore()

  const [result, setResult] = useState<AnalysisResult | null>(currentAnalysis)
  const [isLoading, setIsLoading] = useState(!currentAnalysis || currentAnalysis.analysis_id !== id)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'graph' | 'list' | 'counter'>('graph')

  // Fetch from backend if not in store
  useEffect(() => {
    if (currentAnalysis?.analysis_id === id) {
      setResult(currentAnalysis)
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    api.getAnalysis(id)
      .then((data) => {
        setResult(data)
        setCurrentAnalysis(data)
        setIsLoading(false)
      })
      .catch((err) => {
        setError(err.message)
        setIsLoading(false)
      })
  }, [id, currentAnalysis, setCurrentAnalysis])

  const handleNodeClick = useCallback(
    (nodeId: string) => {
      selectNode(nodeId === selectedNodeId ? null : nodeId)
      // On mobile, switch to counter tab
      setActiveTab('counter')
    },
    [selectedNodeId, selectNode],
  )

  const selectedNode = result?.argument_graph.nodes.find((n) => n.id === selectedNodeId) ?? null
  const counter =
    result?.counter_arguments.find((c) => c.target_node_id === selectedNodeId) ?? null

  if (error) {
    return (
      <div style={{ background: 'var(--bg-primary)', minHeight: '100vh' }}>
        <Navbar />
        <div className="max-w-2xl mx-auto px-4 py-20 text-center">
          <div
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border mb-4"
            style={{
              background: 'var(--accent-counter-bg)',
              borderColor: 'var(--accent-counter-border)',
              color: 'var(--accent-counter)',
            }}
          >
            <AlertCircle className="w-4 h-4" />
            <span className="text-sm">{error}</span>
          </div>
          <br />
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm"
            style={{ color: 'var(--accent-claim)' }}
          >
            <ArrowLeft className="w-4 h-4" />
            Back to analysis
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      <Navbar />

      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-1.5 text-sm transition-colors hover:opacity-80"
              style={{ color: 'var(--text-muted)' }}
            >
              <ArrowLeft className="w-4 h-4" />
              New analysis
            </Link>
            <span style={{ color: 'var(--border)' }}>/</span>
            <span
              className="text-xs font-mono"
              style={{ color: 'var(--text-faint)' }}
            >
              {id.slice(0, 8)}...
            </span>
          </div>
        </div>

        {/* Strength meter */}
        {isLoading ? (
          <SkeletonPanel height="100px" />
        ) : result ? (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4"
          >
            <OverallStrengthMeter
              score={result.overall_strength}
              processingTimeMs={result.processing_time_ms}
              nodeCount={result.argument_graph.nodes.length}
            />
          </motion.div>
        ) : null}

        {/* Mobile tabs */}
        <div
          className="flex lg:hidden rounded-xl border mb-4 p-1"
          style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)' }}
        >
          {[
            { id: 'list', label: 'Segments' },
            { id: 'graph', label: 'Graph' },
            { id: 'counter', label: 'Counter' },
          ].map((tab) => (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className="flex-1 py-2 rounded-lg text-xs font-medium transition-all"
              style={{
                background: activeTab === tab.id ? 'var(--bg-card)' : 'transparent',
                color: activeTab === tab.id ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Desktop 3-column / Mobile tabbed */}
        <div className="grid grid-cols-1 lg:grid-cols-[28%_1fr_28%] gap-4" style={{ height: 'calc(100vh - 280px)', minHeight: '500px' }}>
          {/* Left: Segment list */}
          <div
            className={`rounded-2xl border overflow-hidden ${activeTab !== 'list' ? 'hidden lg:block' : ''}`}
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
          >
            {isLoading ? (
              <div className="p-4 space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <SkeletonPanel key={i} height="80px" />
                ))}
              </div>
            ) : result ? (
              <ArgumentSegmentList
                nodes={result.argument_graph.nodes}
                selectedNodeId={selectedNodeId}
                onNodeClick={handleNodeClick}
                analysisId={id}
              />
            ) : null}
          </div>

          {/* Center: Graph */}
          <div className={activeTab !== 'graph' ? 'hidden lg:block' : ''}>
            {isLoading ? (
              <SkeletonPanel height="100%" />
            ) : result ? (
              <ArgumentGraph
                nodes={result.argument_graph.nodes}
                edges={result.argument_graph.edges}
                selectedNodeId={selectedNodeId}
                onNodeClick={handleNodeClick}
              />
            ) : null}
          </div>

          {/* Right: Counter panel */}
          <div
            className={`rounded-2xl border overflow-hidden ${activeTab !== 'counter' ? 'hidden lg:block' : ''}`}
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
          >
            {isLoading ? (
              <div className="p-4 space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <SkeletonPanel key={i} height="100px" />
                ))}
              </div>
            ) : (
              <CounterArgumentPanel
                selectedNode={selectedNode}
                counter={counter}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
