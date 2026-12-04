import type { RefObject } from 'react'
import { Menu, Plus, Sparkles } from 'lucide-react'
import type { SummaryCounts } from '../types/workspace'
import { ActionMenu } from './ActionMenu'

interface BoardHeaderProps {
  boardName: string
  counts: SummaryCounts
  canDeleteBoard: boolean
  isSummarizing: boolean
  summarizeButtonRef: RefObject<HTMLButtonElement>
  onOpenMobileSidebar: () => void
  onOpenRenameBoard: () => void
  onOpenDeleteBoard: () => void
  onOpenAddList: () => void
  onSummarizeBoard: () => void
}

export function BoardHeader({
  boardName,
  counts,
  canDeleteBoard,
  isSummarizing,
  summarizeButtonRef,
  onOpenMobileSidebar,
  onOpenRenameBoard,
  onOpenDeleteBoard,
  onOpenAddList,
  onSummarizeBoard,
}: BoardHeaderProps) {
  const completionPercent =
    counts.total === 0 ? 0 : Math.round((counts.done / counts.total) * 100)

  return (
    <header className="relative rounded-2xl bg-[#142A23] text-white shadow-sm sm:min-h-[160px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
      >
        <img
          src="/images/forest-banner.webp"
          alt=""
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0C2019]/92 via-[#142A23]/65 to-[#142A23]/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A1B15]/75 via-transparent to-[#0A1B15]/20" />
      </div>

      <div className="relative z-10 flex min-h-[154px] flex-col justify-between gap-4 px-5 py-5 sm:min-h-[160px] sm:flex-row sm:items-end sm:px-7 sm:py-6">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenMobileSidebar}
              aria-label="Open board navigation"
              className="rounded-xl border border-white/20 bg-white/10 p-2 text-white backdrop-blur-xs hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="flex min-w-0 items-center gap-1.5">
              <h1 className="truncate text-2xl font-semibold tracking-tight text-white sm:text-[28px]">
                {boardName}
              </h1>
              <ActionMenu
                buttonLabel={`Board actions for ${boardName}`}
                tone="dark"
                align="left"
                items={[
                  {
                    label: 'Rename board',
                    onSelect: onOpenRenameBoard,
                  },
                  {
                    label: 'Delete board',
                    onSelect: onOpenDeleteBoard,
                    disabled: !canDeleteBoard,
                    disabledHint: 'At least one board is required',
                    danger: true,
                  },
                ]}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-[#E2ECE6] sm:text-[13px]">
              {counts.done} of {counts.total} cards done
            </span>
            <div
              role="progressbar"
              aria-label="Board completion"
              aria-valuenow={completionPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 w-36 overflow-hidden rounded-full bg-white/25 sm:w-52"
            >
              <div
                className="h-full rounded-full bg-[#44C776] transition-all duration-300"
                style={{ width: `${completionPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenAddList}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-sm font-medium text-[#172720] shadow-xs transition-colors hover:bg-[#F5F7F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#142A23]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add list</span>
          </button>

          <button
            ref={summarizeButtonRef}
            type="button"
            onClick={onSummarizeBoard}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D8F3DC] px-4 py-2 text-sm font-medium text-[#142A23] shadow-xs transition-colors hover:bg-[#C6ECCB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#142A23]"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{isSummarizing ? 'Summarizing...' : 'Summarize board'}</span>
          </button>
        </div>
      </div>
    </header>
  )
}
