import type { CSSProperties, HTMLAttributes } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import type { Card } from '../types/workspace'
import { PriorityBadge } from './Badges'

interface KanbanCardBodyProps {
  card: Card
  onOpen?: () => void
  dragHandleProps?: HTMLAttributes<HTMLButtonElement>
  isOverlay?: boolean
}

export function KanbanCardBody({
  card,
  onOpen,
  dragHandleProps,
  isOverlay = false,
}: KanbanCardBodyProps) {
  return (
    <div
      className={`group flex items-start gap-2 rounded-xl border bg-white p-3.5 transition-shadow ${
        isOverlay
          ? 'border-[#24624F]/40 shadow-2xl ring-2 ring-[#24624F]/20'
          : 'border-[#DCE4DB] shadow-[0_1px_2px_rgba(23,39,32,0.05)] hover:border-[#C2D0C2] hover:shadow-sm'
      }`}
    >
      <button
        type="button"
        {...dragHandleProps}
        aria-label={`Drag ${card.title}`}
        className="mt-0.5 shrink-0 cursor-grab rounded-md p-0.5 text-[#9AA9A0] transition-colors hover:bg-[#EDF1EC] hover:text-[#172720] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F] active:cursor-grabbing"
      >
        <GripVertical className="h-4 w-4" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onOpen}
        aria-label={`Edit card ${card.title}`}
        className="min-w-0 flex-1 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
      >
        <div className="text-[14px] font-semibold leading-snug text-[#172720] break-words">
          {card.title}
        </div>
        {card.priority ? (
          <div className="mt-2">
            <PriorityBadge priority={card.priority} />
          </div>
        ) : null}
      </button>
    </div>
  )
}

interface KanbanCardProps {
  card: Card
  listId: string
  onOpen: (card: Card) => void
}

export function KanbanCard({ card, listId, onOpen }: KanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    data: {
      type: 'card',
      cardId: card.id,
      listId,
    },
  })

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        aria-hidden="true"
        className="min-h-[64px] rounded-xl border-2 border-dashed border-[#24624F]/55 bg-[#DCEEE2]/50"
      />
    )
  }

  return (
    <div ref={setNodeRef} style={style}>
      <KanbanCardBody
        card={card}
        onOpen={() => onOpen(card)}
        dragHandleProps={{ ...attributes, ...listeners }}
      />
    </div>
  )
}
