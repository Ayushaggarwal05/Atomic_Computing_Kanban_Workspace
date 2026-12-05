import type {
  Board,
  SummaryErrorPayload,
  SummaryResponse,
} from '../types/workspace'

const DEFAULT_REQUEST_TIMEOUT_MS = 45_000
const DEFAULT_MAX_RETRIES = 1
const DEFAULT_RETRY_DELAY_MS = 1200

const NON_RETRYABLE_CODES = new Set([
  'missing_configuration',
  'provider_auth_error',
  'provider_model_unavailable',
  'provider_quota_exceeded',
  'board_too_large',
  'payload_too_large',
  'validation_error',
  'invalid_json',
])

function isRetryableSummaryError(error: SummaryApiError): boolean {
  if (NON_RETRYABLE_CODES.has(error.code)) {
    return false
  }
  return (
    error.status === 0 ||
    error.status === 502 ||
    error.status === 503 ||
    error.status === 504
  )
}

function waitWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      window.clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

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

export function warmUpSummaryService(options?: {
  fetcher?: typeof fetch
  baseUrl?: string
}): void {
  const fetcher: typeof fetch =
    options?.fetcher ?? ((input, init) => fetch(input, init))
  const baseUrl = (options?.baseUrl ?? getApiBaseUrl()).replace(/\/+$/, '')
  void Promise.resolve(fetcher(`${baseUrl}/health`, { cache: 'no-store' })).catch(
    () => {
      // Best-effort background wake-up for sleeping free-tier hosts.
    },
  )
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

async function runSummaryAttempt(
  requestBody: unknown,
  options: {
    fetcher: typeof fetch
    baseUrl: string
    timeoutMs: number
    signal?: AbortSignal
  },
): Promise<SummaryResponse> {
  const timeoutController = new AbortController()
  let timedOut = false
  const timeoutId = window.setTimeout(() => {
    timedOut = true
    timeoutController.abort()
  }, options.timeoutMs)

  const handleExternalAbort = () => timeoutController.abort()
  if (options.signal) {
    if (options.signal.aborted) {
      window.clearTimeout(timeoutId)
      throw new DOMException('Aborted', 'AbortError')
    }
    options.signal.addEventListener('abort', handleExternalAbort, { once: true })
  }

  let response: Response
  try {
    const fetchFn = options.fetcher
    response = await fetchFn(`${options.baseUrl}/api/summary`, {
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
      options.signal?.aborted ||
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
    options.signal?.removeEventListener('abort', handleExternalAbort)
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

export async function summarizeBoard(
  board: Board,
  options?: {
    signal?: AbortSignal
    fetcher?: typeof fetch
    baseUrl?: string
    timeoutMs?: number
    maxRetries?: number
    retryDelayMs?: number
    onRetry?: (attempt: number, maxAttempts: number) => void
  },
): Promise<SummaryResponse> {
  const fetcher: typeof fetch =
    options?.fetcher ?? ((input, init) => fetch(input, init))
  const baseUrl = (options?.baseUrl ?? getApiBaseUrl()).replace(/\/+$/, '')
  const timeoutMs = options?.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS
  const maxRetries = options?.maxRetries ?? DEFAULT_MAX_RETRIES
  const retryDelayMs = options?.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS
  const maxAttempts = 1 + Math.max(0, maxRetries)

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

  let lastError: unknown
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await runSummaryAttempt(requestBody, {
        fetcher,
        baseUrl,
        timeoutMs,
        signal: options?.signal,
      })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error
      }
      lastError = error
      const canRetry =
        attempt < maxAttempts &&
        error instanceof SummaryApiError &&
        isRetryableSummaryError(error)
      if (!canRetry) {
        throw error
      }
      const nextAttempt = attempt + 1
      options?.onRetry?.(nextAttempt, maxAttempts)
      await waitWithSignal(retryDelayMs, options?.signal)
    }
  }

  throw lastError
}
