import { useState, type FormEvent } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Check, Plus, X } from 'lucide-react'
import type { BoardList, Card, CardPriority } from '../types/workspace'
import { ActionMenu } from './ActionMenu'
import { StatusDot } from './Badges'
import { KanbanCard } from './KanbanCard'

interface KanbanColumnProps {
  list: BoardList
  fluidDesktop: boolean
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
  fluidDesktop,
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
      className={`flex flex-col rounded-xl border border-[#DCE4DB] bg-[#EDF1EC] p-3.5 ${
        fluidDesktop
          ? 'w-[280px] shrink-0 md:w-full md:min-w-0'
          : 'w-[285px] shrink-0'
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        {renaming ? (
          <form onSubmit={handleRenameSubmit} className="w-full space-y-1.5">
            <div className="flex items-center gap-1.5">
              <StatusDot status={list.status} />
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
          <>
            <div className="flex min-w-0 items-center gap-2">
              <StatusDot status={list.status} />
              <h2 className="truncate text-[15px] font-semibold text-[#172720]">
                {list.name}
              </h2>
              <span
                className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-[#52645A]"
                aria-label={`${list.cards.length} cards`}
              >
                {list.cards.length}
              </span>
            </div>

            <ActionMenu
              buttonLabel={`Actions for ${list.name} list`}
              items={[
                {
                  label: 'Rename list',
                  onSelect: () => {
                    setListNameDraft(list.name)
                    setRenameError(null)
                    setRenaming(true)
                  },
                },
                {
                  label: 'Delete list',
                  onSelect: () => onDeleteList(list.id),
                  disabled: !canDelete,
                  disabledHint: 'Empty this list first',
                  danger: true,
                },
              ]}
            />
          </>
        )}
      </div>

      <div
        ref={setNodeRef}
        data-list-dropzone={list.id}
        className={`flex min-h-[108px] flex-1 flex-col gap-2.5 rounded-xl transition-colors ${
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
              className={`flex min-h-[108px] flex-1 items-center justify-center rounded-xl border border-dashed px-4 text-center text-xs ${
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
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-semibold text-[#24624F] transition-colors hover:bg-white/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add card</span>
          </button>
        )}
      </div>
    </section>
  )
}
