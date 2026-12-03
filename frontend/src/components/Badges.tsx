import type { CardPriority, WorkflowStatus } from '../types/workspace'

const STATUS_STYLES: Record<
  WorkflowStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  todo: {
    label: 'To Do',
    bg: 'bg-[#E2E9E1]',
    text: 'text-[#394A40]',
    dot: 'bg-[#52645A]',
  },
  in_progress: {
    label: 'In Progress',
    bg: 'bg-[#F9EBCB]',
    text: 'text-[#704B0D]',
    dot: 'bg-[#9A6B16]',
  },
  done: {
    label: 'Done',
    bg: 'bg-[#DCEEE2]',
    text: 'text-[#23563E]',
    dot: 'bg-[#24624F]',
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
    className: 'bg-[#E6EDE6] text-[#3F5347]',
  },
}

export function StatusBadge({ status }: { status: WorkflowStatus }) {
  const style = STATUS_STYLES[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium tracking-wide ${style.bg} ${style.text}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${style.dot}`}
        aria-hidden="true"
      />
      <span>{style.label}</span>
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
