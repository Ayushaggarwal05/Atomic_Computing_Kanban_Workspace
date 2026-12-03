import { useEffect, useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import type { BoardList, Card, CardPriority } from '../types/workspace'
import { Modal } from './Modal'

const STATUS_LABEL = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
} as const

interface CardEditorModalProps {
  card: Card | null
  currentListId: string
  lists: BoardList[]
  onClose: () => void
  onSave: (payload: {
    cardId: string
    title: string
    description?: string
    priority?: CardPriority
    targetListId: string
  }) => void
  onDelete: (cardId: string) => void
}

export function CardEditorModal({
  card,
  currentListId,
  lists,
  onClose,
  onSave,
  onDelete,
}: CardEditorModalProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<CardPriority | ''>('')
  const [targetListId, setTargetListId] = useState(currentListId)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!card) return
    setTitle(card.title)
    setDescription(card.description ?? '')
    setPriority(card.priority ?? '')
    setTargetListId(currentListId)
    setError(null)
  }, [card, currentListId])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!card) return

    const trimmed = title.trim()
    if (!trimmed) {
      setError('Card title cannot be blank.')
      return
    }

    onSave({
      cardId: card.id,
      title: trimmed,
      description: description.trim() || undefined,
      priority: priority || undefined,
      targetListId,
    })
    onClose()
  }

  return (
    <Modal
      open={card !== null}
      title="Edit card"
      description="Update card details or move it to another list."
      onClose={onClose}
    >
      {card ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="edit-card-title"
              className="mb-1.5 block text-xs font-semibold text-[#172720]"
            >
              Title
            </label>
            <input
              id="edit-card-title"
              type="text"
              maxLength={200}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value)
                if (error) setError(null)
              }}
              className="w-full rounded-xl border border-[#DCE4DB] px-3 py-2 text-sm text-[#172720] focus:border-[#24624F] focus:outline-none focus:ring-2 focus:ring-[#24624F]/20"
            />
            {error ? (
              <p role="alert" className="mt-1.5 text-xs text-[#8A302D]">
                {error}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="edit-card-description"
              className="mb-1.5 block text-xs font-semibold text-[#172720]"
            >
              Description
            </label>
            <textarea
              id="edit-card-description"
              rows={4}
              maxLength={2000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Add notes, acceptance criteria, or links..."
              className="w-full rounded-xl border border-[#DCE4DB] px-3 py-2 text-sm text-[#172720] placeholder-[#829388] focus:border-[#24624F] focus:outline-none focus:ring-2 focus:ring-[#24624F]/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-card-priority"
                className="mb-1.5 block text-xs font-semibold text-[#172720]"
              >
                Priority
              </label>
              <select
                id="edit-card-priority"
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as CardPriority | '')
                }
                className="w-full rounded-xl border border-[#DCE4DB] bg-white px-3 py-2 text-sm text-[#172720] focus:border-[#24624F] focus:outline-none focus:ring-2 focus:ring-[#24624F]/20"
              >
                <option value="">None</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-card-list"
                className="mb-1.5 block text-xs font-semibold text-[#172720]"
              >
                Move to list
              </label>
              <select
                id="edit-card-list"
                value={targetListId}
                onChange={(event) => setTargetListId(event.target.value)}
                className="w-full rounded-xl border border-[#DCE4DB] bg-white px-3 py-2 text-sm text-[#172720] focus:border-[#24624F] focus:outline-none focus:ring-2 focus:ring-[#24624F]/20"
              >
                {lists.map((list) => (
                  <option key={list.id} value={list.id}>
                    {list.name} ({STATUS_LABEL[list.status]})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE4DB] pt-4">
            <button
              type="button"
              onClick={() => {
                onDelete(card.id)
                onClose()
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F0C8C6] bg-[#FDF4F4] px-3 py-2 text-xs font-semibold text-[#8A302D] transition-colors hover:bg-[#F9E3E2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8A302D]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete card</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#DCE4DB] bg-white px-4 py-2 text-sm font-medium text-[#52645A] transition-colors hover:bg-[#EDF1EC] hover:text-[#172720] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#24624F] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1D5141] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F] focus-visible:ring-offset-2"
              >
                Save changes
              </button>
            </div>
          </div>
        </form>
      ) : null}
    </Modal>
  )
}
