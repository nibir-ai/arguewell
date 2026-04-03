'use client'

import { useEffect, useMemo } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type NodeTypes,
  BackgroundVariant,
  MarkerType,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { motion } from 'framer-motion'
import type { AnalysisNode, AnalysisEdge, NodeType } from '@/lib/types'
import {
  NODE_TYPE_COLORS,
  NODE_TYPE_LABELS,
  EDGE_COLORS,
  strengthColor,
} from '@/lib/types'

// ── Custom Flow Node ───────────────────────────────────────────────────────

function GraphNode({ data, selected }: { data: AnalysisNode & { onClick: (id: string) => void }; selected?: boolean }) {
  const color = NODE_TYPE_COLORS[data.type]
  const label = NODE_TYPE_LABELS[data.type]

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
      onClick={() => data.onClick(data.id)}
      className="cursor-pointer"
      style={{
        outline: selected ? `2px solid ${color}` : 'none',
        outlineOffset: '2px',
        borderRadius: '12px',
      }}
    >
      <div
        className="relative px-4 py-3 border min-w-[160px] max-w-[220px]"
        style={{
          background: selected ? `${color}18` : 'var(--bg-card)',
          borderColor: selected ? color : `${color}40`,
          borderRadius:
            data.type === 'EVIDENCE'
              ? '4px'
              : data.type === 'WARRANT'
                ? '50% / 30%'
                : '12px',
          boxShadow: selected ? `0 0 16px ${color}30` : 'var(--shadow-card)',
        }}
      >
        {/* Type badge */}
        <div className="flex items-center gap-1.5 mb-2">
          <span
            className="w-2 h-2 rounded-full flex-shrink-0"
            style={{ background: color }}
          />
          <span
            className="text-[10px] font-mono font-semibold uppercase tracking-wider"
            style={{ color }}
          >
            {label}
          </span>
          <span
            className="ml-auto text-[9px] font-mono px-1.5 py-0.5 rounded"
            style={{
              background: `${strengthColor(data.strength_score)}20`,
              color: strengthColor(data.strength_score),
            }}
          >
            {data.strength_score.toFixed(1)}
          </span>
        </div>

        {/* Text preview */}
        <p
          className="text-xs leading-relaxed line-clamp-3"
          style={{ color: 'var(--text-secondary)' }}
        >
          {data.text}
        </p>

        {/* Confidence bar */}
        <div
          className="mt-2 h-0.5 rounded-full"
          style={{ background: 'var(--border)' }}
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${data.confidence * 100}%`,
              background: color,
            }}
          />
        </div>
      </div>
    </motion.div>
  )
}

const nodeTypes: NodeTypes = {
  argumentNode: GraphNode as never,
}

// ── Layout Algorithm (simple hierarchical) ────────────────────────────────

function layoutNodes(
  apiNodes: AnalysisNode[],
): { x: number; y: number }[] {
  if (!apiNodes.length) return []

  const levelMap: Record<string, number> = {}
  const nodeIndex: Record<string, number> = {}
  apiNodes.forEach((n, i) => (nodeIndex[n.id] = i))

  // Assign levels by type
  const typeLevels: Record<NodeType, number> = {
    CLAIM: 0,
    WARRANT: 1,
    PREMISE: 2,
    EVIDENCE: 3,
  }
  apiNodes.forEach((n) => {
    levelMap[n.id] = typeLevels[n.type] ?? 2
  })

  // Group by level
  const levelGroups: Record<number, string[]> = {}
  Object.entries(levelMap).forEach(([id, level]) => {
    if (!levelGroups[level]) levelGroups[level] = []
    levelGroups[level].push(id)
  })

  const positions: Record<string, { x: number; y: number }> = {}
  const HORIZONTAL_GAP = 280
  const VERTICAL_GAP = 160

  Object.entries(levelGroups).forEach(([levelStr, ids]) => {
    const level = Number(levelStr)
    const totalWidth = (ids.length - 1) * HORIZONTAL_GAP
    ids.forEach((id, i) => {
      positions[id] = {
        x: i * HORIZONTAL_GAP - totalWidth / 2,
        y: level * VERTICAL_GAP,
      }
    })
  })

  return apiNodes.map((n) => positions[n.id] ?? { x: 0, y: 0 })
}

// ── Main Component ─────────────────────────────────────────────────────────

interface Props {
  nodes: AnalysisNode[]
  edges: AnalysisEdge[]
  selectedNodeId: string | null
  onNodeClick: (id: string) => void
}

export function ArgumentGraph({ nodes: apiNodes, edges: apiEdges, selectedNodeId, onNodeClick }: Props) {
  const positions = useMemo(() => layoutNodes(apiNodes), [apiNodes])

  const flowNodes: Node[] = useMemo(
    () =>
      apiNodes.map((n, i) => ({
        id: n.id,
        type: 'argumentNode',
        position: positions[i] ?? { x: 0, y: i * 160 },
        data: { ...n, onClick: onNodeClick },
        selected: n.id === selectedNodeId,
      })),
    [apiNodes, positions, selectedNodeId, onNodeClick],
  )

  const flowEdges: Edge[] = useMemo(
    () =>
      apiEdges.map((e, i) => ({
        id: `edge-${i}`,
        source: e.source,
        target: e.target,
        label: e.relation,
        labelStyle: {
          fontSize: 10,
          fill: EDGE_COLORS[e.relation],
          fontFamily: 'var(--font-jetbrains-mono, monospace)',
        },
        labelBgStyle: {
          fill: 'var(--bg-card)',
          fillOpacity: 0.9,
        },
        style: {
          stroke: EDGE_COLORS[e.relation],
          strokeWidth: 2,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: EDGE_COLORS[e.relation],
          width: 14,
          height: 14,
        },
        animated: e.relation === 'ATTACKS',
      })),
    [apiEdges],
  )

  const [nodes, setNodes, onNodesChange] = useNodesState(flowNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(flowEdges)

  useEffect(() => {
    setNodes(flowNodes)
    setEdges(flowEdges)
  }, [flowNodes, flowEdges, setNodes, setEdges])

  if (!apiNodes.length) {
    return (
      <div
        className="flex items-center justify-center h-full rounded-xl border"
        style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)' }}
      >
        <p style={{ color: 'var(--text-muted)' }} className="text-sm">
          No argument graph data
        </p>
      </div>
    )
  }

  return (
    <div className="w-full h-full rounded-xl overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.3 }}
        minZoom={0.3}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1}
          color="var(--border-subtle)"
        />
        <Controls showInteractive={false} />
        <MiniMap
          nodeColor={(n) => {
            const type = (n.data as unknown as AnalysisNode).type
            return NODE_TYPE_COLORS[type] ?? '#6b6b85'
          }}
          maskColor="rgba(10,10,15,0.7)"
          position="bottom-right"
        />
      </ReactFlow>
    </div>
  )
}
