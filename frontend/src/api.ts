export type ResultSummary = {
  id: string
  courseName: string
  grade: 'IG' | 'G' | 'VG'
  publishedOn: string
}

export type ResultDetail = ResultSummary & { feedback: string }

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`API-anropet gav HTTP ${status}`)
  }
}

async function get<T>(path: string, token: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  })
  if (!response.ok) throw new ApiError(response.status)
  return response.json()
}

export function getResults(token: string, signal: AbortSignal) {
  return get<{ results: ResultSummary[] }>(
    '/api/results',
    token,
    AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  )
}

export function getResult(id: string, token: string, signal: AbortSignal) {
  return get<ResultDetail>(`/api/results/${encodeURIComponent(id)}`, token, signal)
}
