import type {
  Board,
  BoardList,
  Card,
  CardPriority,
  SummaryCounts,
  WorkflowStatus,
  WorkspaceData,
} from '../types/workspace'

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function computeBoardCounts(board: Board): SummaryCounts {
  const counts: SummaryCounts = { total: 0, todo: 0, in_progress: 0, done: 0 }
  for (const list of board.lists) {
    counts[list.status] += list.cards.length
    counts.total += list.cards.length
  }
  return counts
}

export function moveCardInLists(
  lists: BoardList[],
  params: {
    cardId: string
    targetListId: string
    targetIndex?: number
  },
): BoardList[] {
  const { cardId, targetListId, targetIndex } = params
  const targetExists = lists.some((list) => list.id === targetListId)
  if (!targetExists) return lists

  let movedCard: Card | null = null
  for (const list of lists) {
    const match = list.cards.find((card) => card.id === cardId)
    if (match) {
      movedCard = match
      break
    }
  }
  if (!movedCard) return lists

  return lists.map((list) => {
    const remaining = list.cards.filter((card) => card.id !== cardId)
    if (list.id !== targetListId) {
      return remaining.length === list.cards.length
        ? list
        : { ...list, cards: remaining }
    }

    const insertAt =
      targetIndex === undefined
        ? remaining.length
        : Math.max(0, Math.min(targetIndex, remaining.length))

    const nextCards = [...remaining]
    nextCards.splice(insertAt, 0, movedCard)
    return { ...list, cards: nextCards }
  })
}

export type WorkspaceAction =
  | { type: 'SELECT_BOARD'; boardId: string }
  | { type: 'CREATE_BOARD'; name: string }
  | { type: 'RENAME_BOARD'; boardId: string; name: string }
  | { type: 'DELETE_BOARD'; boardId: string }
  | { type: 'ADD_LIST'; boardId: string; name: string; status: WorkflowStatus }
  | { type: 'RENAME_LIST'; boardId: string; listId: string; name: string }
  | { type: 'DELETE_LIST'; boardId: string; listId: string }
  | {
      type: 'ADD_CARD'
      boardId: string
      listId: string
      title: string
      description?: string
      priority?: CardPriority
    }
  | {
      type: 'UPDATE_CARD'
      boardId: string
      cardId: string
      title: string
      description?: string
      priority?: CardPriority
      targetListId?: string
    }
  | { type: 'DELETE_CARD'; boardId: string; cardId: string }
  | {
      type: 'MOVE_CARD'
      boardId: string
      cardId: string
      targetListId: string
      targetIndex?: number
    }
  | { type: 'RESTORE_BOARD_LISTS'; boardId: string; lists: BoardList[] }

function updateBoardById(
  state: WorkspaceData,
  boardId: string,
  updater: (board: Board) => Board,
): WorkspaceData {
  let changed = false
  const nextBoards = state.boards.map((board) => {
    if (board.id !== boardId) return board
    const updated = updater(board)
    if (updated !== board) changed = true
    return updated
  })
  return changed ? { ...state, boards: nextBoards } : state
}

export function workspaceReducer(
  state: WorkspaceData,
  action: WorkspaceAction,
): WorkspaceData {
  switch (action.type) {
    case 'SELECT_BOARD': {
      if (state.activeBoardId === action.boardId) return state
      const exists = state.boards.some((b) => b.id === action.boardId)
      return exists ? { ...state, activeBoardId: action.boardId } : state
    }

    case 'CREATE_BOARD': {
      const name = action.name.trim()
      if (!name) return state
      const newBoard: Board = {
        id: createId('board'),
        name,
        lists: [
          { id: createId('list'), name: 'To Do', status: 'todo', cards: [] },
          {
            id: createId('list'),
            name: 'In Progress',
            status: 'in_progress',
            cards: [],
          },
          { id: createId('list'), name: 'Done', status: 'done', cards: [] },
        ],
      }
      return {
        ...state,
        activeBoardId: newBoard.id,
        boards: [...state.boards, newBoard],
      }
    }

    case 'RENAME_BOARD': {
      const name = action.name.trim()
      if (!name) return state
      return updateBoardById(state, action.boardId, (board) =>
        board.name === name ? board : { ...board, name },
      )
    }

    case 'DELETE_BOARD': {
      if (state.boards.length <= 1) return state
      const remaining = state.boards.filter(
        (board) => board.id !== action.boardId,
      )
      if (remaining.length === state.boards.length) return state
      const nextActiveId =
        state.activeBoardId === action.boardId
          ? remaining[0]!.id
          : state.activeBoardId
      return {
        ...state,
        activeBoardId: nextActiveId,
        boards: remaining,
      }
    }

    case 'ADD_LIST': {
      const name = action.name.trim()
      if (!name) return state
      const newList: BoardList = {
        id: createId('list'),
        name,
        status: action.status,
        cards: [],
      }
      return updateBoardById(state, action.boardId, (board) => ({
        ...board,
        lists: [...board.lists, newList],
      }))
    }

    case 'RENAME_LIST': {
      const name = action.name.trim()
      if (!name) return state
      return updateBoardById(state, action.boardId, (board) => ({
        ...board,
        lists: board.lists.map((list) =>
          list.id === action.listId ? { ...list, name } : list,
        ),
      }))
    }

    case 'DELETE_LIST': {
      return updateBoardById(state, action.boardId, (board) => {
        const target = board.lists.find((list) => list.id === action.listId)
        if (!target || target.cards.length > 0) return board
        return {
          ...board,
          lists: board.lists.filter((list) => list.id !== action.listId),
        }
      })
    }

    case 'ADD_CARD': {
      const title = action.title.trim()
      if (!title) return state
      const description = action.description?.trim() || undefined
      const newCard: Card = {
        id: createId('card'),
        title,
        ...(description ? { description } : {}),
        ...(action.priority ? { priority: action.priority } : {}),
      }
      return updateBoardById(state, action.boardId, (board) => ({
        ...board,
        lists: board.lists.map((list) =>
          list.id === action.listId
            ? { ...list, cards: [...list.cards, newCard] }
            : list,
        ),
      }))
    }

    case 'UPDATE_CARD': {
      const title = action.title.trim()
      if (!title) return state
      const description = action.description?.trim() || undefined

      return updateBoardById(state, action.boardId, (board) => {
        const updatedLists = board.lists.map((list) => ({
          ...list,
          cards: list.cards.map((card) => {
            if (card.id !== action.cardId) return card
            return {
              id: card.id,
              title,
              ...(description ? { description } : {}),
              ...(action.priority ? { priority: action.priority } : {}),
            }
          }),
        }))

        const currentList = updatedLists.find((list) =>
          list.cards.some((card) => card.id === action.cardId),
        )
        const finalLists =
          action.targetListId &&
          currentList &&
          action.targetListId !== currentList.id
            ? moveCardInLists(updatedLists, {
                cardId: action.cardId,
                targetListId: action.targetListId,
              })
            : updatedLists

        return { ...board, lists: finalLists }
      })
    }

    case 'DELETE_CARD': {
      return updateBoardById(state, action.boardId, (board) => ({
        ...board,
        lists: board.lists.map((list) => ({
          ...list,
          cards: list.cards.filter((card) => card.id !== action.cardId),
        })),
      }))
    }

    case 'MOVE_CARD': {
      return updateBoardById(state, action.boardId, (board) => ({
        ...board,
        lists: moveCardInLists(board.lists, {
          cardId: action.cardId,
          targetListId: action.targetListId,
          targetIndex: action.targetIndex,
        }),
      }))
    }

    case 'RESTORE_BOARD_LISTS': {
      return updateBoardById(state, action.boardId, (board) => ({
        ...board,
        lists: action.lists,
      }))
    }

    default:
      return state
  }
}
