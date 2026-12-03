import { useState, type FormEvent } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import type { BoardList, Card, CardPriority } from '../types/workspace'
import { StatusBadge } from './Badges'
import { KanbanCard } from './KanbanCard'

interface KanbanColumnProps {
  list: BoardList
  isDraggingAnyCard: boolean
  onAddCard: (
    listId: string,
    payload: { title: string; description?: string; priority?: CardPriority },
  ) => void
  onOpenCard: (card: Card) => void
  onRenameList: (listId: string, name: string) => void
  onDeleteList: (listId: string) => void
}

export function KanbanColumn({
  list,
  isDraggingAnyCard,
  onAddCard,
  onOpenCard,
  onRenameList,
  onDeleteList,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: list.id,
    data: {
      type: 'list',
      listId: list.id,
    },
  })

  const [renaming, setRenaming] = useState(false)
  const [listNameDraft, setListNameDraft] = useState(list.name)
  const [renameError, setRenameError] = useState<string | null>(null)

  const [addingCard, setAddingCard] = useState(false)
  const [cardTitle, setCardTitle] = useState('')
  const [cardDescription, setCardDescription] = useState('')
  const [cardPriority, setCardPriority] = useState<CardPriority | ''>('')
  const [cardError, setCardError] = useState<string | null>(null)

  const handleRenameSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = listNameDraft.trim()
    if (!trimmed) {
      setRenameError('List name cannot be blank.')
      return
    }
    onRenameList(list.id, trimmed)
    setRenaming(false)
    setRenameError(null)
  }

  const handleAddCardSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = cardTitle.trim()
    if (!trimmed) {
      setCardError('Card title is required.')
      return
    }
    onAddCard(list.id, {
      title: trimmed,
      description: cardDescription.trim() || undefined,
      priority: cardPriority || undefined,
    })
    setCardTitle('')
    setCardDescription('')
    setCardPriority('')
    setCardError(null)
    setAddingCard(false)
  }

  const canDelete = list.cards.length === 0

  return (
    <section
      aria-label={`${list.name} list`}
      className="flex w-[292px] shrink-0 flex-col rounded-xl border border-[#DCE4DB] bg-[#EDF1EC] p-3"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-center gap-2">
            <StatusBadge status={list.status} />
            <span
              className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-[#52645A]"
              aria-label={`${list.cards.length} cards`}
            >
              {list.cards.length}
            </span>
          </div>

          {renaming ? (
            <form onSubmit={handleRenameSubmit} className="space-y-1.5">
              <div className="flex items-center gap-1">
                <label htmlFor={`rename-list-${list.id}`} className="sr-only">
                  List name
                </label>
                <input
                  id={`rename-list-${list.id}`}
                  type="text"
                  autoFocus
                  maxLength={120}
                  value={listNameDraft}
                  onChange={(event) => {
                    setListNameDraft(event.target.value)
                    if (renameError) setRenameError(null)
                  }}
                  className="w-full rounded-lg border border-[#24624F] bg-white px-2.5 py-1 text-sm font-semibold text-[#172720] focus:outline-none focus:ring-2 focus:ring-[#24624F]/30"
                />
                <button
                  type="submit"
                  aria-label="Save list name"
                  className="rounded-lg bg-[#24624F] p-1.5 text-white hover:bg-[#1D5141] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Cancel renaming list"
                  onClick={() => {
                    setRenaming(false)
                    setListNameDraft(list.name)
                    setRenameError(null)
                  }}
                  className="rounded-lg p-1.5 text-[#52645A] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              {renameError ? (
                <p role="alert" className="text-xs text-[#8A302D]">
                  {renameError}
                </p>
              ) : null}
            </form>
          ) : (
            <h2 className="truncate text-sm font-semibold text-[#172720]">
              {list.name}
            </h2>
          )}
        </div>

        {!renaming ? (
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                setListNameDraft(list.name)
                setRenameError(null)
                setRenaming(true)
              }}
              aria-label={`Rename ${list.name} list`}
              className="rounded-lg p-1.5 text-[#52645A] transition-colors hover:bg-white hover:text-[#172720] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={!canDelete}
              onClick={() => onDeleteList(list.id)}
              title={
                canDelete
                  ? `Delete ${list.name} list`
                  : 'Move or delete all cards before deleting this list'
              }
              aria-label={
                canDelete
                  ? `Delete ${list.name} list`
                  : `Cannot delete ${list.name} while it contains cards`
              }
              className={`rounded-lg p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F] ${
                canDelete
                  ? 'text-[#52645A] hover:bg-[#F9E3E2] hover:text-[#8A302D]'
                  : 'cursor-not-allowed text-[#A8B6AD]'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>

      <div
        ref={setNodeRef}
        data-list-dropzone={list.id}
        className={`flex min-h-[120px] flex-1 flex-col gap-2.5 rounded-xl transition-colors ${
          isOver && isDraggingAnyCard
            ? 'bg-[#DCEEE2]/45 ring-2 ring-[#24624F]/40 ring-inset'
            : ''
        }`}
      >
        <SortableContext
          items={list.cards.map((card) => card.id)}
          strategy={verticalListSortingStrategy}
        >
          {list.cards.length === 0 ? (
            <div
              className={`flex min-h-[120px] flex-1 items-center justify-center rounded-xl border border-dashed px-4 text-center text-xs ${
                isOver && isDraggingAnyCard
                  ? 'border-[#24624F] bg-[#DCEEE2]/50 font-medium text-[#23563E]'
                  : 'border-[#C9D5C8] bg-[#F5F7F3]/75 text-[#52645A]'
              }`}
            >
              Drop a card here
            </div>
          ) : (
            list.cards.map((card) => (
              <KanbanCard
                key={card.id}
                card={card}
                listId={list.id}
                onOpen={onOpenCard}
              />
            ))
          )}
        </SortableContext>
      </div>

      <div className="mt-3">
        {addingCard ? (
          <form
            onSubmit={handleAddCardSubmit}
            className="rounded-xl border border-[#DCE4DB] bg-white p-3 shadow-xs"
          >
            <label
              htmlFor={`new-card-title-${list.id}`}
              className="mb-1 block text-xs font-medium text-[#172720]"
            >
              Card title
            </label>
            <input
              id={`new-card-title-${list.id}`}
              type="text"
              autoFocus
              maxLength={200}
              value={cardTitle}
              onChange={(event) => {
                setCardTitle(event.target.value)
                if (cardError) setCardError(null)
              }}
              placeholder="e.g. Verify analytics events"
              className="w-full rounded-lg border border-[#DCE4DB] px-2.5 py-1.5 text-sm text-[#172720] placeholder-[#829388] focus:border-[#24624F] focus:outline-none focus:ring-2 focus:ring-[#24624F]/20"
            />

            <label
              htmlFor={`new-card-desc-${list.id}`}
              className="mt-2.5 mb-1 block text-xs font-medium text-[#52645A]"
            >
              Description (optional)
            </label>
            <textarea
              id={`new-card-desc-${list.id}`}
              rows={2}
              maxLength={2000}
              value={cardDescription}
              onChange={(event) => setCardDescription(event.target.value)}
              placeholder="Add helpful context..."
              className="w-full resize-none rounded-lg border border-[#DCE4DB] px-2.5 py-1.5 text-xs text-[#172720] placeholder-[#829388] focus:border-[#24624F] focus:outline-none focus:ring-2 focus:ring-[#24624F]/20"
            />

            <label
              htmlFor={`new-card-priority-${list.id}`}
              className="mt-2.5 mb-1 block text-xs font-medium text-[#52645A]"
            >
              Priority (optional)
            </label>
            <select
              id={`new-card-priority-${list.id}`}
              value={cardPriority}
              onChange={(event) =>
                setCardPriority(event.target.value as CardPriority | '')
              }
              className="w-full rounded-lg border border-[#DCE4DB] bg-white px-2.5 py-1.5 text-xs text-[#172720] focus:border-[#24624F] focus:outline-none focus:ring-2 focus:ring-[#24624F]/20"
            >
              <option value="">None</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>

            {cardError ? (
              <p role="alert" className="mt-2 text-xs text-[#8A302D]">
                {cardError}
              </p>
            ) : null}

            <div className="mt-3 flex items-center gap-2">
              <button
                type="submit"
                className="rounded-lg bg-[#24624F] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1D5141] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
              >
                Add card
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingCard(false)
                  setCardTitle('')
                  setCardDescription('')
                  setCardPriority('')
                  setCardError(null)
                }}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#52645A] hover:bg-[#EDF1EC] hover:text-[#172720] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAddingCard(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-transparent px-3 py-2 text-xs font-semibold text-[#24624F] transition-colors hover:border-[#DCE4DB] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add card</span>
          </button>
        )}
      </div>
    </section>
  )
}
