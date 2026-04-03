// ── Enums ──────────────────────────────────────────────────────────────────

export type NodeType = 'CLAIM' | 'PREMISE' | 'EVIDENCE' | 'WARRANT'
export type Stance = 'PRO' | 'CON' | 'NEUTRAL'
export type EdgeRelation = 'SUPPORTS' | 'ATTACKS' | 'QUALIFIES'
export type AnalysisMode = 'fast' | 'thorough'
export type FeedbackType = 'CORRECT' | 'INCORRECT' | 'PARTIAL'

// ── Graph Schemas ──────────────────────────────────────────────────────────

export interface AnalysisNode {
  id: string
  type: NodeType
  text: string
  stance: Stance
  confidence: number  // 0.0–1.0
  strength_score: number  // 0.0–10.0
}

export interface AnalysisEdge {
  source: string
  target: string
  relation: EdgeRelation
}

export interface ArgumentGraph {
  nodes: AnalysisNode[]
  edges: AnalysisEdge[]
}

// ── Counter-Argument ───────────────────────────────────────────────────────

export interface CounterArgument {
  target_node_id: string
  counter_text: string
  reasoning_chain: string[]
  strength_score: number  // 0.0–10.0
}

// ── Main Response ──────────────────────────────────────────────────────────

export interface AnalysisResult {
  analysis_id: string
  argument_graph: ArgumentGraph
  counter_arguments: CounterArgument[]
  overall_strength: number  // 0.0–10.0
  processing_time_ms: number
}

// ── Requests ───────────────────────────────────────────────────────────────

export interface AnalyzeRequest {
  text: string
  mode: AnalysisMode
  generate_counter: boolean
}

export interface FeedbackRequest {
  analysis_id: string
  node_id: string
  feedback_type: FeedbackType
  corrected_label?: NodeType
}

// ── History ────────────────────────────────────────────────────────────────

export interface AnalysisSummary {
  analysis_id: string
  preview: string
  overall_strength: number
  mode: string
  created_at: string
}

// ── Health ─────────────────────────────────────────────────────────────────

export interface HealthResponse {
  status: string
  environment: string
  device: string
  models_loaded: Record<string, boolean>
  redis_ok: boolean
  db_ok: boolean
}

// ── UI State ───────────────────────────────────────────────────────────────

export interface HistoryEntry {
  id: string
  preview: string
  timestamp: string
  strength: number
}

// ── Design Helpers ─────────────────────────────────────────────────────────

export const NODE_TYPE_COLORS: Record<NodeType, string> = {
  CLAIM: '#4f8ef7',
  PREMISE: '#7c5cbf',
  EVIDENCE: '#2eb87e',
  WARRANT: '#e8a23c',
}

export const NODE_TYPE_LABELS: Record<NodeType, string> = {
  CLAIM: 'Claim',
  PREMISE: 'Premise',
  EVIDENCE: 'Evidence',
  WARRANT: 'Warrant',
}

export const EDGE_COLORS: Record<EdgeRelation, string> = {
  SUPPORTS: '#2eb87e',
  ATTACKS: '#e84c3d',
  QUALIFIES: '#6b6b85',
}

export const STANCE_COLORS: Record<Stance, string> = {
  PRO: '#2eb87e',
  CON: '#e84c3d',
  NEUTRAL: '#6b6b85',
}

export function strengthColor(score: number): string {
  if (score <= 3.5) return '#e84c3d'
  if (score <= 6.5) return '#e8a23c'
  return '#2eb87e'
}
