import { useState, type FormEvent } from 'react'
import { AlertTriangle, Check, Plus, X } from 'lucide-react'
import type { Board } from '../types/workspace'

export type PersistenceStatus = 'pending' | 'saved' | 'error'

interface SidebarProps {
  boards: Board[]
  activeBoardId: string
  onSelectBoard: (boardId: string) => void
  onCreateBoard: (name: string) => void
  mobileOpen: boolean
  onCloseMobile: () => void
  persistenceStatus: PersistenceStatus
}

function TopographicContours() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-80 overflow-hidden"
      style={{
        maskImage:
          'linear-gradient(to top, rgba(0, 0, 0, 0.95) 15%, rgba(0, 0, 0, 0.45) 55%, transparent 100%)',
        WebkitMaskImage:
          'linear-gradient(to top, rgba(0, 0, 0, 0.95) 15%, rgba(0, 0, 0, 0.45) 55%, transparent 100%)',
      }}
    >
      <svg
        viewBox="0 0 240 320"
        fill="none"
        preserveAspectRatio="none"
        className="h-full w-full text-[#2D5847]"
      >
        <path
          d="M-30 295C20 260 55 280 95 250C135 220 170 245 255 205"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeOpacity="0.48"
        />
        <path
          d="M-25 255C25 225 62 242 108 212C148 186 184 210 255 168"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeOpacity="0.42"
        />
        <path
          d="M-20 218C32 186 70 205 115 174C160 144 198 172 258 130"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeOpacity="0.36"
        />
        <path
          d="M-15 178C38 148 78 168 126 135C170 105 205 130 258 92"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeOpacity="0.3"
        />
        <path
          d="M-10 138C45 110 85 128 135 95C178 68 214 90 260 55"
          stroke="currentColor"
          strokeWidth="1"
          strokeOpacity="0.24"
        />
        <path
          d="M-35 320C15 288 48 308 92 282C136 256 178 278 250 242"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeOpacity="0.52"
        />
        <path
          d="M-10 330C35 308 75 322 125 298C168 278 202 296 255 272"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeOpacity="0.55"
        />
      </svg>
    </div>
  )
}

export function Sidebar({
  boards,
  activeBoardId,
  onSelectBoard,
  onCreateBoard,
  mobileOpen,
  onCloseMobile,
  persistenceStatus,
}: SidebarProps) {
  const [creating, setCreating] = useState(false)
  const [boardName, setBoardName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = boardName.trim()
    if (!trimmed) {
      setError('Board name cannot be blank.')
      return
    }
    onCreateBoard(trimmed)
    setBoardName('')
    setError(null)
    setCreating(false)
    onCloseMobile()
  }

  const sidebarContent = (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#142A23] text-white">
      <TopographicContours />

      <div className="relative z-10 flex items-center justify-between px-4 pt-5 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2E7D5B] text-white shadow-xs">
            <svg
              viewBox="0 0 18 18"
              className="h-4 w-4"
              fill="none"
              aria-hidden="true"
            >
              <rect x="2.5" y="3" width="3" height="12" rx="1" fill="currentColor" />
              <rect x="7.5" y="3" width="3" height="8" rx="1" fill="currentColor" />
              <rect x="12.5" y="3" width="3" height="10" rx="1" fill="currentColor" />
            </svg>
          </span>
          <div className="min-w-0">
            <span className="block truncate text-[15px] font-semibold tracking-tight text-white">
              Launchboard
            </span>
            <span className="block truncate text-[11px] text-[#9EB5AA]">
              Kanban Workspace
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-[#C3D4CC] hover:bg-[#244236] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:hidden"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="relative z-10 flex-1 overflow-y-auto px-3 py-2">
        <div className="mb-2 flex items-center justify-between px-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8FA89C]">
            Boards
          </span>
          <span className="text-[11px] font-medium text-[#8FA89C]">
            {boards.length}
          </span>
        </div>

        <nav aria-label="Boards" className="space-y-1">
          {boards.map((board) => {
            const isSelected = board.id === activeBoardId
            return (
              <button
                key={board.id}
                type="button"
                aria-current={isSelected ? 'page' : undefined}
                onClick={() => {
                  onSelectBoard(board.id)
                  onCloseMobile()
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  isSelected
                    ? 'bg-[#244236] text-white shadow-xs'
                    : 'text-[#D3E0D9] hover:bg-[#1C382E] hover:text-white'
                }`}
              >
                <span className="truncate">{board.name}</span>
                <span
                  className={`ml-2 flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-medium ${
                    isSelected
                      ? 'bg-[#142A23]/65 text-[#D7E6DF]'
                      : 'text-[#95ACA2]'
                  }`}
                >
                  {board.lists.reduce((sum, list) => sum + list.cards.length, 0)}
                </span>
              </button>
            )
          })}
        </nav>

        <div className="mt-3">
          {creating ? (
            <form
              onSubmit={handleSubmit}
              className="rounded-xl border border-white/15 bg-[#1B352C]/95 p-3"
            >
              <label
                htmlFor="new-board-name"
                className="mb-1.5 block text-xs font-medium text-[#D3E0D9]"
              >
                Board name
              </label>
              <input
                id="new-board-name"
                type="text"
                autoFocus
                maxLength={120}
                value={boardName}
                onChange={(event) => {
                  setBoardName(event.target.value)
                  if (error) setError(null)
                }}
                placeholder="e.g. Q2 Roadmap"
                className="w-full rounded-lg border border-white/20 bg-[#142A23] px-2.5 py-1.5 text-sm text-white placeholder-[#829A8F] focus:border-white focus:outline-none focus:ring-1 focus:ring-white"
              />
              {error ? (
                <p role="alert" className="mt-1.5 text-xs text-[#F9C6C4]">
                  {error}
                </p>
              ) : null}
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="submit"
                  className="rounded-lg bg-[#24624F] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#2D7861] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Create board
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreating(false)
                    setBoardName('')
                    setError(null)
                  }}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#C3D4CC] hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="flex w-full items-center gap-2 rounded-xl border border-white/15 bg-[#19352B]/70 px-3 py-2 text-sm font-medium text-[#D3E0D9] transition-colors hover:border-white/30 hover:bg-[#204035] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New board</span>
            </button>
          )}
        </div>
      </div>

      <div className="relative z-10 px-4 py-4">
        {persistenceStatus === 'saved' ? (
          <div className="flex items-center gap-2 text-xs text-[#C6D8CE]">
            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#3BB26B] text-white">
              <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
            </span>
            <span>Saved on this device</span>
          </div>
        ) : persistenceStatus === 'error' ? (
          <div className="flex items-center gap-2 text-xs text-[#F9C6C4]">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Not saved to device storage</span>
          </div>
        ) : null}
      </div>
    </div>
  )

  return (
    <>
      <aside className="hidden w-[232px] shrink-0 lg:block">
        {sidebarContent}
      </aside>

      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Board navigation"
        >
          <div
            className="fixed inset-0 bg-[#172720]/50"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[232px] max-w-[85vw]">
            {sidebarContent}
          </aside>
        </div>
      ) : null}
    </>
  )
}
