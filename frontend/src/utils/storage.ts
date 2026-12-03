import { createSeedWorkspace } from '../data/seed'
import type {
  Board,
  BoardList,
  Card,
  CardPriority,
  WorkflowStatus,
  WorkspaceData,
} from '../types/workspace'

export const STORAGE_KEY = 'launchboard:v1'

const VALID_STATUSES = new Set<WorkflowStatus>(['todo', 'in_progress', 'done'])
const VALID_PRIORITIES = new Set<CardPriority>(['low', 'medium', 'high'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonBlankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function sanitizeCard(raw: unknown): Card | null {
  if (!isRecord(raw)) return null
  if (!isNonBlankString(raw.id) || !isNonBlankString(raw.title)) return null

  const card: Card = {
    id: raw.id.trim(),
    title: raw.title.trim(),
  }

  if (typeof raw.description === 'string' && raw.description.trim().length > 0) {
    card.description = raw.description.trim()
  }

  if (
    typeof raw.priority === 'string' &&
    VALID_PRIORITIES.has(raw.priority as CardPriority)
  ) {
    card.priority = raw.priority as CardPriority
  }

  return card
}

function sanitizeList(raw: unknown): BoardList | null {
  if (!isRecord(raw)) return null
  if (!isNonBlankString(raw.id) || !isNonBlankString(raw.name)) return null
  if (
    typeof raw.status !== 'string' ||
    !VALID_STATUSES.has(raw.status as WorkflowStatus)
  ) {
    return null
  }
  if (!Array.isArray(raw.cards)) return null

  const cards: Card[] = []
  for (const rawCard of raw.cards) {
    const card = sanitizeCard(rawCard)
    if (!card) return null
    cards.push(card)
  }

  return {
    id: raw.id.trim(),
    name: raw.name.trim(),
    status: raw.status as WorkflowStatus,
    cards,
  }
}

function sanitizeBoard(raw: unknown): Board | null {
  if (!isRecord(raw)) return null
  if (!isNonBlankString(raw.id) || !isNonBlankString(raw.name)) return null
  if (!Array.isArray(raw.lists)) return null

  const lists: BoardList[] = []
  for (const rawList of raw.lists) {
    const list = sanitizeList(rawList)
    if (!list) return null
    lists.push(list)
  }

  return {
    id: raw.id.trim(),
    name: raw.name.trim(),
    lists,
  }
}

export function parseWorkspacePayload(rawJson: string): WorkspaceData | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawJson)
  } catch {
    return null
  }

  if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.boards)) {
    return null
  }

  const boards: Board[] = []
  for (const rawBoard of parsed.boards) {
    const board = sanitizeBoard(rawBoard)
    if (!board) return null
    boards.push(board)
  }

  if (boards.length === 0) {
    return null
  }

  const activeExists =
    typeof parsed.activeBoardId === 'string' &&
    boards.some((board) => board.id === parsed.activeBoardId)

  const activeBoardId = activeExists
    ? (parsed.activeBoardId as string)
    : boards[0]!.id

  return {
    version: 1,
    activeBoardId,
    boards,
  }
}

export interface LoadWorkspaceResult {
  workspace: WorkspaceData
  notice: string | null
  storageAvailable: boolean
}

export function loadWorkspaceFromStorage(
  storage: Pick<Storage, 'getItem'> | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : undefined,
): LoadWorkspaceResult {
  if (!storage) {
    return {
      workspace: createSeedWorkspace(),
      notice:
        'Browser storage is unavailable. Changes stay in this tab only until storage is enabled.',
      storageAvailable: false,
    }
  }

  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (raw === null) {
      return {
        workspace: createSeedWorkspace(),
        notice: null,
        storageAvailable: true,
      }
    }

    const restored = parseWorkspacePayload(raw)
    if (!restored) {
      return {
        workspace: createSeedWorkspace(),
        notice:
          'Saved board data was malformed and could not be restored. Loaded the starter board.',
        storageAvailable: true,
      }
    }

    return {
      workspace: restored,
      notice: null,
      storageAvailable: true,
    }
  } catch {
    return {
      workspace: createSeedWorkspace(),
      notice:
        'Could not read browser storage. Loaded the starter board in memory.',
      storageAvailable: false,
    }
  }
}

export interface SaveWorkspaceResult {
  ok: boolean
  error: string | null
}

export function saveWorkspaceToStorage(
  workspace: WorkspaceData,
  storage: Pick<Storage, 'setItem'> | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : undefined,
): SaveWorkspaceResult {
  if (!storage) {
    return {
      ok: false,
      error:
        'Changes could not be saved because browser storage is unavailable.',
    }
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(workspace))
    return { ok: true, error: null }
  } catch {
    return {
      ok: false,
      error:
        'Changes are visible in this tab, but could not be saved to browser storage.',
    }
  }
}
