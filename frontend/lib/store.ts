'use client'

import { create } from 'zustand'
import { persist, subscribeWithSelector } from 'zustand/middleware'
import { api } from './api'
import type {
  AnalysisMode,
  AnalysisResult,
  FeedbackType,
  HistoryEntry,
  NodeType,
} from './types'

interface ArgueWellStore {
  // ── Input ──────────────────────────────────────────────────
  inputText: string
  analysisMode: AnalysisMode

  // ── Analysis ───────────────────────────────────────────────
  currentAnalysis: AnalysisResult | null
  isLoading: boolean
  error: string | null

  // ── UI ─────────────────────────────────────────────────────
  selectedNodeId: string | null
  theme: 'dark' | 'light'

  // ── History ────────────────────────────────────────────────
  analysisHistory: HistoryEntry[]

  // ── Actions ────────────────────────────────────────────────
  setInputText: (text: string) => void
  setMode: (mode: AnalysisMode) => void
  analyzeText: () => Promise<string | null>
  selectNode: (id: string | null) => void
  toggleTheme: () => void
  clearError: () => void
  setCurrentAnalysis: (result: AnalysisResult) => void
  submitFeedback: (
    nodeId: string,
    type: FeedbackType,
    correctedLabel?: NodeType,
  ) => Promise<void>
  addToHistory: (entry: HistoryEntry) => void
}

export const useArgueWellStore = create<ArgueWellStore>()(
  subscribeWithSelector(
    persist(
      (set, get) => ({
        // ── Initial state ──────────────────────────────────────
        inputText: '',
        analysisMode: 'fast',
        currentAnalysis: null,
        isLoading: false,
        error: null,
        selectedNodeId: null,
        theme: 'dark',
        analysisHistory: [],

        // ── Actions ────────────────────────────────────────────
        setInputText: (text) => set({ inputText: text, error: null }),

        setMode: (mode) => set({ analysisMode: mode }),

        analyzeText: async () => {
          const { inputText, analysisMode } = get()
          if (!inputText.trim()) {
            set({ error: 'Please enter some text to analyze.' })
            return null
          }
          if (inputText.trim().length < 50) {
            set({ error: 'Text must be at least 50 characters.' })
            return null
          }

          set({ isLoading: true, error: null, selectedNodeId: null })

          try {
            const result = await api.analyze({
              text: inputText.trim(),
              mode: analysisMode,
              generate_counter: true,
            })

            set({ currentAnalysis: result, isLoading: false })

            // Add to history
            const entry: HistoryEntry = {
              id: result.analysis_id,
              preview: inputText.slice(0, 100) + (inputText.length > 100 ? '...' : ''),
              timestamp: new Date().toISOString(),
              strength: result.overall_strength,
            }
            set((s) => ({
              analysisHistory: [entry, ...s.analysisHistory].slice(0, 50),
            }))

            return result.analysis_id
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Analysis failed. Please try again.'
            set({ isLoading: false, error: msg })
            return null
          }
        },

        selectNode: (id) => set({ selectedNodeId: id }),

        toggleTheme: () =>
          set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),

        clearError: () => set({ error: null }),

        setCurrentAnalysis: (result) => set({ currentAnalysis: result }),

        submitFeedback: async (nodeId, type, correctedLabel) => {
          const { currentAnalysis } = get()
          if (!currentAnalysis) return

          try {
            await api.submitFeedback({
              analysis_id: currentAnalysis.analysis_id,
              node_id: nodeId,
              feedback_type: type,
              corrected_label: correctedLabel,
            })
          } catch (err) {
            console.error('Feedback submission failed:', err)
          }
        },

        addToHistory: (entry) =>
          set((s) => ({
            analysisHistory: [entry, ...s.analysisHistory].slice(0, 50),
          })),
      }),
      {
        name: 'arguewell-store',
        partialize: (s) => ({
          theme: s.theme,
          analysisMode: s.analysisMode,
          analysisHistory: s.analysisHistory,
        }),
      },
    ),
  ),
)
