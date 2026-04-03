import {
  AnalysisResult,
  AnalyzeRequest,
  AnalysisSummary,
  FeedbackRequest,
} from './types'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1'

class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

async function request<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  })

  if (!res.ok) {
    let msg = `Request failed: ${res.status}`
    try {
      const err = await res.json()
      msg = err.detail ?? msg
    } catch { /* ignore */ }
    throw new ApiError(res.status, msg)
  }

  // 204 No Content
  if (res.status === 204) return undefined as T
  return res.json()
}

// ── API Methods ────────────────────────────────────────────────────────────

export const api = {
  analyze(payload: AnalyzeRequest): Promise<AnalysisResult> {
    return request<AnalysisResult>('/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  getAnalysis(id: string): Promise<AnalysisResult> {
    return request<AnalysisResult>(`/analysis/${id}`)
  },

  getHistory(limit = 20, offset = 0): Promise<AnalysisSummary[]> {
    return request<AnalysisSummary[]>(`/history?limit=${limit}&offset=${offset}`)
  },

  submitFeedback(payload: FeedbackRequest): Promise<void> {
    return request<void>('/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },
}

export { ApiError }
