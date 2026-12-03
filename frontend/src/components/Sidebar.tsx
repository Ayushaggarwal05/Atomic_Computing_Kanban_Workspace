import { useState, type FormEvent } from 'react'
import { Kanban, Plus, X } from 'lucide-react'
import type { Board } from '../types/workspace'

interface SidebarProps {
  boards: Board[]
  activeBoardId: string
  onSelectBoard: (boardId: string) => void
  onCreateBoard: (name: string) => void
  mobileOpen: boolean
  onCloseMobile: () => void
}

export function Sidebar({
  boards,
  activeBoardId,
  onSelectBoard,
  onCreateBoard,
  mobileOpen,
  onCloseMobile,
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
    <div className="flex h-full flex-col bg-[#142A23] text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#24624F] text-white shadow-sm">
            <Kanban className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <span className="block text-base font-semibold tracking-tight text-white">
              Launchboard
            </span>
            <span className="block text-[11px] text-[#A9BEB5]">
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

      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="mb-2 flex items-center justify-between px-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#95ACA2]">
            Boards
          </span>
          <span className="text-[11px] text-[#95ACA2]">{boards.length}</span>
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
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  isSelected
                    ? 'bg-[#244236] text-white shadow-xs'
                    : 'text-[#D3E0D9] hover:bg-[#1D372E] hover:text-white'
                }`}
              >
                <span className="truncate">{board.name}</span>
                <span
                  className={`ml-2 shrink-0 rounded-full px-1.5 py-0.5 text-[11px] ${
                    isSelected
                      ? 'bg-[#142A23]/60 text-[#D7E6DF]'
                      : 'text-[#95ACA2]'
                  }`}
                >
                  {board.lists.reduce((sum, list) => sum + list.cards.length, 0)}
                </span>
              </button>
            )
          })}
        </nav>

        <div className="mt-4">
          {creating ? (
            <form
              onSubmit={handleSubmit}
              className="rounded-xl border border-white/15 bg-[#1B352C] p-3"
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
              className="flex w-full items-center gap-2 rounded-xl border border-dashed border-white/20 px-3 py-2.5 text-sm font-medium text-[#D3E0D9] transition-colors hover:border-white/40 hover:bg-[#1B352C] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New board</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <>
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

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
          <aside className="relative z-10 w-72 max-w-[85vw]">
            {sidebarContent}
          </aside>
        </div>
      ) : null}
    </>
  )
}
