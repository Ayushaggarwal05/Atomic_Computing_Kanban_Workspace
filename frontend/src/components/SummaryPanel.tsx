import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ListTodo,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react'
import type { SummaryCounts, SummaryResponse } from '../types/workspace'

export type SummaryPanelState =
  | { status: 'idle' }
  | { status: 'loading'; retryAttempt?: number; maxAttempts?: number }
  | { status: 'success'; data: SummaryResponse; outdated: boolean }
  | { status: 'error'; message: string }

interface SummaryDrawerProps {
  open: boolean
  boardName: string
  liveCounts: SummaryCounts
  state: SummaryPanelState
  returnFocusRef: RefObject<HTMLButtonElement>
  onClose: () => void
  onGenerate: () => void
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function CountPill({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone: 'neutral' | 'todo' | 'in_progress' | 'done'
}) {
  const toneClass = {
    neutral: 'bg-[#F5F7F3] text-[#172720] border-[#DCE4DB]',
    todo: 'bg-[#E2E9E1] text-[#394A40] border-[#DCE4DB]',
    in_progress: 'bg-[#F9EBCB] text-[#704B0D] border-[#EFE0BC]',
    done: 'bg-[#DCEEE2] text-[#23563E] border-[#CBE3D4]',
  }[tone]

  return (
    <div className={`rounded-xl border px-3 py-2 ${toneClass}`}>
      <div className="text-[11px] font-medium opacity-85">{label}</div>
      <div className="mt-0.5 text-lg font-semibold leading-tight">{value}</div>
    </div>
  )
}

function SummarySection({
  title,
  items,
  emptyLabel,
  icon,
}: {
  title: string
  items: string[]
  emptyLabel: string
  icon: React.ReactNode
}) {
  return (
    <section aria-label={title}>
      <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#52645A]">
        {icon}
        <span>{title}</span>
      </h3>
      {items.length === 0 ? (
        <p className="mt-1.5 text-sm text-[#52645A]">{emptyLabel}</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {items.map((item, idx) => (
            <li
              key={`${title}-${idx}`}
              className="rounded-lg border border-[#DCE4DB] bg-[#F5F7F3] px-3 py-2 text-sm leading-snug text-[#172720]"
            >
              {item}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function SummaryDrawer({
  open,
  boardName,
  liveCounts,
  state,
  returnFocusRef,
  onClose,
  onGenerate,
}: SummaryDrawerProps) {
  const titleId = useId()
  const drawerRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const wasOpenRef = useRef(false)
  const [showWakeHint, setShowWakeHint] = useState(false)

  useEffect(() => {
    if (state.status !== 'loading') {
      setShowWakeHint(false)
      return
    }
    const hintTimer = window.setTimeout(() => {
      setShowWakeHint(true)
    }, 4000)
    return () => window.clearTimeout(hintTimer)
  }, [state.status])

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true
      const timer = window.setTimeout(() => {
        closeButtonRef.current?.focus()
      }, 0)

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onClose()
          return
        }

        if (event.key === 'Tab' && drawerRef.current) {
          const focusable = Array.from(
            drawerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
          )
          if (focusable.length === 0) {
            event.preventDefault()
            return
          }
          const first = focusable[0]!
          const last = focusable[focusable.length - 1]!
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first.focus()
          }
        }
      }

      document.addEventListener('keydown', handleKeyDown)
      return () => {
        window.clearTimeout(timer)
        document.removeEventListener('keydown', handleKeyDown)
      }
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false
      returnFocusRef.current?.focus()
    }
  }, [open, onClose, returnFocusRef])

  if (!open) return null

  const displayCounts =
    state.status === 'success' && !state.outdated
      ? state.data.counts
      : liveCounts

  const isBoardEmpty = liveCounts.total === 0
  const isSuccessEmpty =
    state.status === 'success' &&
    state.data.counts.total === 0 &&
    state.data.completed.length === 0 &&
    state.data.in_progress.length === 0 &&
    state.data.next_steps.length === 0

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#172720]/35 backdrop-blur-[1px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex h-full w-full flex-col border-l border-[#DCE4DB] bg-white p-5 text-[#172720] shadow-2xl outline-none sm:w-[400px]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#DCE4DB] pb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Sparkles
                className="h-4 w-4 shrink-0 text-[#24624F]"
                aria-hidden="true"
              />
              <h2 id={titleId} className="text-base font-semibold text-[#172720]">
                AI Summary
              </h2>
            </div>
            <p className="mt-0.5 truncate text-xs text-[#52645A]">
              {boardName}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {state.status === 'success' ? (
              <button
                type="button"
                onClick={onGenerate}
                aria-label="Refresh AI summary"
                className="inline-flex items-center gap-1 rounded-lg border border-[#DCE4DB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#172720] transition-colors hover:bg-[#F5F7F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Refresh</span>
              </button>
            ) : null}

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close AI summary drawer"
              className="rounded-lg p-1.5 text-[#52645A] transition-colors hover:bg-[#EDF1EC] hover:text-[#172720] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <CountPill label="Total cards" value={displayCounts.total} tone="neutral" />
          <CountPill label="To Do" value={displayCounts.todo} tone="todo" />
          <CountPill
            label="In Progress"
            value={displayCounts.in_progress}
            tone="in_progress"
          />
          <CountPill label="Done" value={displayCounts.done} tone="done" />
        </div>

        <div className="mt-5 flex-1 overflow-y-auto pr-1">
          {state.status === 'loading' ? (
            <div role="status" aria-live="polite" className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-[#24624F]">
                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>
                  {state.retryAttempt && state.retryAttempt > 1
                    ? 'Still working — retrying automatically...'
                    : showWakeHint
                      ? 'Still processing — waking up server...'
                      : 'Summarizing board cards...'}
                </span>
              </div>
              {state.retryAttempt && state.retryAttempt > 1 ? (
                <p className="rounded-lg border border-[#EFE0BC] bg-[#F9EBCB]/60 px-3 py-2 text-xs leading-relaxed text-[#704B0D]">
                  The server took longer than expected, so we&apos;re trying one
                  more time automatically (attempt {state.retryAttempt} of{' '}
                  {state.maxAttempts ?? 2}).
                </p>
              ) : showWakeHint ? (
                <p className="text-xs leading-relaxed text-[#52645A]">
                  Waking up the summary server if it was asleep — we&apos;ll
                  retry automatically if needed.
                </p>
              ) : null}
              <div className="space-y-2">
                <div className="h-12 animate-pulse rounded-lg bg-[#EDF1EC]" />
                <div className="h-12 animate-pulse rounded-lg bg-[#EDF1EC]" />
                <div className="h-12 animate-pulse rounded-lg bg-[#EDF1EC]" />
              </div>
            </div>
          ) : state.status === 'error' ? (
            <div
              role="alert"
              className="rounded-xl border border-[#F0C8C6] bg-[#FDF4F4] p-4 text-sm text-[#8A302D]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium">Could not generate summary</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#7A2D2A]">
                    {state.message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onGenerate}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#24624F] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1D5141] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Try again</span>
              </button>
            </div>
          ) : state.status === 'idle' ? (
            isBoardEmpty ? (
              <div className="rounded-xl border border-dashed border-[#DCE4DB] bg-[#F5F7F3] p-4 text-sm text-[#52645A]">
                This board has no cards yet. Add cards to a list, then click{' '}
                <span className="font-medium text-[#172720]">
                  Summarize board
                </span>
                .
              </div>
            ) : (
              <div className="rounded-xl border border-[#DCE4DB] bg-[#F5F7F3] p-4">
                <p className="text-sm leading-relaxed text-[#52645A]">
                  Click{' '}
                  <span className="font-medium text-[#172720]">
                    Summarize board
                  </span>{' '}
                  to generate a concise overview of completed work, active
                  tasks, and next steps.
                </p>
              </div>
            )
          ) : isSuccessEmpty ? (
            <div className="rounded-xl border border-dashed border-[#DCE4DB] bg-[#F5F7F3] p-4 text-sm text-[#52645A]">
              No cards to summarize on this board yet. Add a card and refresh
              the summary.
            </div>
          ) : (
            <div className="space-y-4 pb-4">
              {state.outdated ? (
                <div
                  role="status"
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#EFE0BC] bg-[#F9EBCB] px-3 py-2 text-xs text-[#704B0D]"
                >
                  <span>Board changed since this summary ran.</span>
                  <button
                    type="button"
                    onClick={onGenerate}
                    className="shrink-0 font-semibold underline underline-offset-2 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
                  >
                    Update
                  </button>
                </div>
              ) : null}

              <SummarySection
                title="Completed"
                items={state.data.completed}
                emptyLabel="No completed cards yet."
                icon={
                  <CheckCircle2
                    className="h-3.5 w-3.5 text-[#23563E]"
                    aria-hidden="true"
                  />
                }
              />
              <SummarySection
                title="In progress"
                items={state.data.in_progress}
                emptyLabel="Nothing currently in progress."
                icon={
                  <Clock
                    className="h-3.5 w-3.5 text-[#704B0D]"
                    aria-hidden="true"
                  />
                }
              />
              <SummarySection
                title="Next steps"
                items={state.data.next_steps}
                emptyLabel="No pending next steps."
                icon={
                  <ListTodo
                    className="h-3.5 w-3.5 text-[#52645A]"
                    aria-hidden="true"
                  />
                }
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
