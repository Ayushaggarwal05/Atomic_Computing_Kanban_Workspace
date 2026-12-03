import type {
  Board,
  SummaryErrorPayload,
  SummaryResponse,
} from '../types/workspace'

export class SummaryApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, options: { status: number; code: string }) {
    super(message)
    this.name = 'SummaryApiError'
    this.status = options.status
    this.code = options.code
  }
}

export function getApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL ?? '').trim()
  if (configured) {
    return configured.replace(/\/+$/, '')
  }
  return 'http://localhost:8000'
}

function isSummaryResponse(value: unknown): value is SummaryResponse {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  const counts = record.counts as Record<string, unknown> | undefined
  if (
    !counts ||
    typeof counts.total !== 'number' ||
    typeof counts.todo !== 'number' ||
    typeof counts.in_progress !== 'number' ||
    typeof counts.done !== 'number'
  ) {
    return false
  }

  return (
    Array.isArray(record.completed) &&
    Array.isArray(record.in_progress) &&
    Array.isArray(record.next_steps)
  )
}

export async function summarizeBoard(
  board: Board,
  options?: { signal?: AbortSignal; fetcher?: typeof fetch; baseUrl?: string },
): Promise<SummaryResponse> {
  const fetcher = options?.fetcher ?? fetch
  const baseUrl = (options?.baseUrl ?? getApiBaseUrl()).replace(/\/+$/, '')

  const requestBody = {
    board: {
      id: board.id,
      name: board.name,
      lists: board.lists.map((list) => ({
        id: list.id,
        name: list.name,
        status: list.status,
        cards: list.cards.map((card) => ({
          id: card.id,
          title: card.title,
          description: card.description ?? null,
          priority: card.priority ?? null,
        })),
      })),
    },
  }

  let response: Response
  try {
    response = await fetcher(`${baseUrl}/api/summary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
      signal: options?.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    throw new SummaryApiError(
      'Unable to reach the summary service. Check that the backend server is running and try again.',
      { status: 0, code: 'network_error' },
    )
  }

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    const errPayload = (payload ?? {}) as SummaryErrorPayload
    throw new SummaryApiError(
      errPayload.detail ||
        `Summary request failed with status ${response.status}.`,
      {
        status: response.status,
        code: errPayload.error || 'summary_failed',
      },
    )
  }

  if (!isSummaryResponse(payload)) {
    throw new SummaryApiError(
      'The summary service returned an unexpected response format.',
      { status: response.status, code: 'invalid_response' },
    )
  }

  return payload
}
