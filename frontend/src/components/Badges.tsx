import type { CardPriority, WorkflowStatus } from '../types/workspace'

const STATUS_DOT_STYLES: Record<
  WorkflowStatus,
  { label: string; dot: string }
> = {
  todo: {
    label: 'To Do',
    dot: 'bg-[#7F8C84]',
  },
  in_progress: {
    label: 'In Progress',
    dot: 'bg-[#E5A01D]',
  },
  done: {
    label: 'Done',
    dot: 'bg-[#22A954]',
  },
}

const PRIORITY_STYLES: Record<
  CardPriority,
  { label: string; className: string }
> = {
  high: {
    label: 'High',
    className: 'bg-[#F9E3E2] text-[#8A302D]',
  },
  medium: {
    label: 'Medium',
    className: 'bg-[#F9EBCB] text-[#704B0D]',
  },
  low: {
    label: 'Low',
    className: 'bg-[#DCEEE2] text-[#23563E]',
  },
}

export function StatusDot({ status }: { status: WorkflowStatus }) {
  const style = STATUS_DOT_STYLES[status]
  return (
    <span className="inline-flex shrink-0 items-center">
      <span
        className={`h-2.5 w-2.5 rounded-full ${style.dot}`}
        aria-hidden="true"
      />
      <span className="sr-only">Status: {style.label}</span>
    </span>
  )
}

export function PriorityBadge({ priority }: { priority: CardPriority }) {
  const style = PRIORITY_STYLES[priority]
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${style.className}`}
    >
      {style.label} priority
    </span>
  )
}
