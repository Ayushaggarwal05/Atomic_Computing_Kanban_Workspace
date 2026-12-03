export type WorkflowStatus = 'todo' | 'in_progress' | 'done'

export type CardPriority = 'low' | 'medium' | 'high'

export interface Card {
  id: string
  title: string
  description?: string
  priority?: CardPriority
}

export interface BoardList {
  id: string
  name: string
  status: WorkflowStatus
  cards: Card[]
}

export interface Board {
  id: string
  name: string
  lists: BoardList[]
}

export interface WorkspaceData {
  version: 1
  activeBoardId: string
  boards: Board[]
}

export interface SummaryCounts {
  total: number
  todo: number
  in_progress: number
  done: number
}

export interface SummaryResponse {
  counts: SummaryCounts
  completed: string[]
  in_progress: string[]
  next_steps: string[]
}

export interface SummaryErrorPayload {
  error?: string
  detail?: string
}
