import type {
  Board,
  SummaryErrorPayload,
  SummaryResponse,
} from '../types/workspace'

const DEFAULT_REQUEST_TIMEOUT_MS = 25_000

const FALLBACK_STATUS_MESSAGES: Record<number, string> = {
  413: 'This board is too large to summarize at once. Try shortening long descriptions or splitting cards across boards.',
  422: 'Some board fields could not be validated. Check for blank titles or oversized boards.',
  429: 'AI summary quota or rate limit was reached. Please wait a moment and try again.',
  500: 'The summary server hit an unexpected error. Please try again.',
  502: 'The AI summary provider returned an invalid or unavailable response. Please try again.',
  503: 'The summary service is currently unavailable or not configured.',
  504: 'The AI summary request timed out. Please try again.',
}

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
  options?: {
    signal?: AbortSignal
    fetcher?: typeof fetch
    baseUrl?: string
    timeoutMs?: number
  },
): Promise<SummaryResponse> {
  const fetcher = options?.fetcher ?? fetch
  const baseUrl = (options?.baseUrl ?? getApiBaseUrl()).replace(/\/+$/, '')
  const timeoutMs = options?.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS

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

  const timeoutController = new AbortController()
  let timedOut = false
  const timeoutId = window.setTimeout(() => {
    timedOut = true
    timeoutController.abort()
  }, timeoutMs)

  const handleExternalAbort = () => timeoutController.abort()
  if (options?.signal) {
    if (options.signal.aborted) {
      window.clearTimeout(timeoutId)
      throw new DOMException('Aborted', 'AbortError')
    }
    options.signal.addEventListener('abort', handleExternalAbort, { once: true })
  }

  let response: Response
  try {
    response = await fetcher(`${baseUrl}/api/summary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
      signal: timeoutController.signal,
    })
  } catch (error) {
    if (timedOut) {
      throw new SummaryApiError(
        'The summary request timed out. If the backend server is waking up, please wait a moment and try again.',
        { status: 504, code: 'request_timeout' },
      )
    }
    if (
      options?.signal?.aborted ||
      (error instanceof DOMException && error.name === 'AbortError')
    ) {
      throw error
    }
    throw new SummaryApiError(
      'Unable to reach the summary service. Check that the backend server is running and try again.',
      { status: 0, code: 'network_error' },
    )
  } finally {
    window.clearTimeout(timeoutId)
    options?.signal?.removeEventListener('abort', handleExternalAbort)
  }

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    const errPayload = (payload ?? {}) as SummaryErrorPayload
    const fallbackMessage =
      FALLBACK_STATUS_MESSAGES[response.status] ??
      `Summary request failed with status ${response.status}.`
    throw new SummaryApiError(errPayload.detail || fallbackMessage, {
      status: response.status,
      code: errPayload.error || `http_${response.status}`,
    })
  }

  if (!isSummaryResponse(payload)) {
    throw new SummaryApiError(
      'The summary service returned an unexpected response format.',
      { status: response.status, code: 'invalid_response' },
    )
  }

  return payload
}
