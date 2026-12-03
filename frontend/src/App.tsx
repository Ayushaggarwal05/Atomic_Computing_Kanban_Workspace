import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import {
  AlertTriangle,
  Menu,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { summarizeBoard } from './api/summary'
import {
  AddListModal,
  DeleteBoardModal,
  RenameBoardModal,
} from './components/BoardAndListDialogs'
import { CardEditorModal } from './components/CardEditorModal'
import { KanbanCardBody } from './components/KanbanCard'
import { KanbanColumn } from './components/KanbanColumn'
import { Sidebar } from './components/Sidebar'
import { SummaryPanel, type SummaryPanelState } from './components/SummaryPanel'
import {
  computeBoardCounts,
  workspaceReducer,
} from './state/workspaceReducer'
import type {
  BoardList,
  Card,
  CardPriority,
  SummaryResponse,
  WorkflowStatus,
} from './types/workspace'
import {
  loadWorkspaceFromStorage,
  saveWorkspaceToStorage,
} from './utils/storage'

type StoredSummaryEntry =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: SummaryResponse; signature: string }
  | { status: 'error'; message: string }

function findCardLocation(
  lists: BoardList[],
  cardId: string,
): { list: BoardList; index: number; card: Card } | null {
  for (const list of lists) {
    const index = list.cards.findIndex((card) => card.id === cardId)
    if (index !== -1) {
      return { list, index, card: list.cards[index]! }
    }
  }
  return null
}

function getDropTarget(
  lists: BoardList[],
  event: DragOverEvent | DragEndEvent,
): { targetListId: string; targetIndex: number } | null {
  const { active, over } = event
  if (!over) return null

  const activeId = String(active.id)
  const overId = String(over.id)
  const activeLocation = findCardLocation(lists, activeId)
  if (!activeLocation) return null

  const overListDirect = lists.find((list) => list.id === overId)
  if (overListDirect) {
    return {
      targetListId: overListDirect.id,
      targetIndex: overListDirect.cards.length,
    }
  }

  const overLocation = findCardLocation(lists, overId)
  if (!overLocation) return null

  const sameList = activeLocation.list.id === overLocation.list.id
  if (sameList) {
    return {
      targetListId: overLocation.list.id,
      targetIndex: overLocation.index,
    }
  }

  const activeRect = active.rect.current.translated
  const isBelowOverItem =
    activeRect !== null &&
    activeRect.top > over.rect.top + over.rect.height / 2

  return {
    targetListId: overLocation.list.id,
    targetIndex: isBelowOverItem
      ? overLocation.index + 1
      : overLocation.index,
  }
}

export function App() {
  const [initialLoad] = useState(() => loadWorkspaceFromStorage())
  const [workspace, dispatch] = useReducer(
    workspaceReducer,
    initialLoad.workspace,
  )

  const [storageWarning, setStorageWarning] = useState<string | null>(
    initialLoad.notice,
  )
  const hasHydratedWriteRef = useRef(false)

  useEffect(() => {
    if (!hasHydratedWriteRef.current) {
      hasHydratedWriteRef.current = true
      return
    }
    const result = saveWorkspaceToStorage(workspace)
    if (!result.ok) {
      setStorageWarning(result.error)
    } else if (
      storageWarning &&
      storageWarning.includes('could not be saved')
    ) {
      setStorageWarning(null)
    }
  }, [workspace, storageWarning])

  const activeBoard = useMemo(
    () =>
      workspace.boards.find((board) => board.id === workspace.activeBoardId) ??
      workspace.boards[0]!,
    [workspace.boards, workspace.activeBoardId],
  )

  const liveCounts = useMemo(
    () => computeBoardCounts(activeBoard),
    [activeBoard],
  )
  const boardSignature = useMemo(
    () => JSON.stringify(activeBoard),
    [activeBoard],
  )

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [renameBoardOpen, setRenameBoardOpen] = useState(false)
  const [deleteBoardOpen, setDeleteBoardOpen] = useState(false)
  const [addListOpen, setAddListOpen] = useState(false)
  const [editingCardId, setEditingCardId] = useState<string | null>(null)

  const editingLocation = useMemo(
    () =>
      editingCardId ? findCardLocation(activeBoard.lists, editingCardId) : null,
    [activeBoard.lists, editingCardId],
  )

  const [summaryMap, setSummaryMap] = useState<
    Record<string, StoredSummaryEntry>
  >({})
  const summaryControllersRef = useRef<Record<string, AbortController>>({})
  const inFlightSignatureRef = useRef<Record<string, string>>({})

  useEffect(() => {
    const controllers = summaryControllersRef.current
    return () => {
      Object.values(controllers).forEach((controller) => controller.abort())
    }
  }, [])

  const currentSummaryState: SummaryPanelState = useMemo(() => {
    const entry = summaryMap[activeBoard.id]
    if (!entry || entry.status === 'idle') return { status: 'idle' }
    if (entry.status === 'loading') return { status: 'loading' }
    if (entry.status === 'error') {
      return { status: 'error', message: entry.message }
    }
    return {
      status: 'success',
      data: entry.data,
      outdated: entry.signature !== boardSignature,
    }
  }, [summaryMap, activeBoard.id, boardSignature])

  const handleSummarizeBoard = useCallback(async () => {
    const targetBoard = activeBoard
    const targetSignature = JSON.stringify(targetBoard)

    if (inFlightSignatureRef.current[targetBoard.id] === targetSignature) {
      return
    }

    summaryControllersRef.current[targetBoard.id]?.abort()
    const controller = new AbortController()
    summaryControllersRef.current[targetBoard.id] = controller
    inFlightSignatureRef.current[targetBoard.id] = targetSignature

    setSummaryMap((prev) => ({
      ...prev,
      [targetBoard.id]: { status: 'loading' },
    }))

    try {
      const data = await summarizeBoard(targetBoard, {
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      setSummaryMap((prev) => ({
        ...prev,
        [targetBoard.id]: {
          status: 'success',
          data,
          signature: targetSignature,
        },
      }))
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return
      }
      const message =
        error instanceof Error
          ? error.message
          : 'Failed to generate AI summary.'
      setSummaryMap((prev) => ({
        ...prev,
        [targetBoard.id]: { status: 'error', message },
      }))
    } finally {
      if (summaryControllersRef.current[targetBoard.id] === controller) {
        delete summaryControllersRef.current[targetBoard.id]
        delete inFlightSignatureRef.current[targetBoard.id]
      }
    }
  }, [activeBoard])

  // Drag and drop state
  const [activeDragCardId, setActiveDragCardId] = useState<string | null>(null)
  const preDragListsRef = useRef<BoardList[] | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )

  const activeDragCard = useMemo(() => {
    if (!activeDragCardId) return null
    return findCardLocation(activeBoard.lists, activeDragCardId)?.card ?? null
  }, [activeBoard.lists, activeDragCardId])

  const handleDragStart = (event: DragStartEvent) => {
    preDragListsRef.current = activeBoard.lists
    setActiveDragCardId(String(event.active.id))
  }

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event
    if (!over) return

    const activeId = String(active.id)
    const overId = String(over.id)
    if (activeId === overId) return

    const activeLocation = findCardLocation(activeBoard.lists, activeId)
    if (!activeLocation) return

    const target = getDropTarget(activeBoard.lists, event)
    if (!target) return

    if (activeLocation.list.id === target.targetListId) {
      return
    }

    dispatch({
      type: 'MOVE_CARD',
      boardId: activeBoard.id,
      cardId: activeId,
      targetListId: target.targetListId,
      targetIndex: target.targetIndex,
    })
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    const savedSnapshot = preDragListsRef.current
    preDragListsRef.current = null
    setActiveDragCardId(null)

    if (!over) {
      if (savedSnapshot) {
        dispatch({
          type: 'RESTORE_BOARD_LISTS',
          boardId: activeBoard.id,
          lists: savedSnapshot,
        })
      }
      return
    }

    const activeId = String(active.id)
    const target = getDropTarget(activeBoard.lists, event)
    if (!target) return

    dispatch({
      type: 'MOVE_CARD',
      boardId: activeBoard.id,
      cardId: activeId,
      targetListId: target.targetListId,
      targetIndex: target.targetIndex,
    })
  }

  const handleDragCancel = () => {
    const savedSnapshot = preDragListsRef.current
    preDragListsRef.current = null
    setActiveDragCardId(null)
    if (savedSnapshot) {
      dispatch({
        type: 'RESTORE_BOARD_LISTS',
        boardId: activeBoard.id,
        lists: savedSnapshot,
      })
    }
  }

  const handleDeleteBoard = useCallback(
    (boardId: string) => {
      summaryControllersRef.current[boardId]?.abort()
      delete summaryControllersRef.current[boardId]
      delete inFlightSignatureRef.current[boardId]
      setSummaryMap((prev) => {
        if (!(boardId in prev)) return prev
        const next = { ...prev }
        delete next[boardId]
        return next
      })
      setEditingCardId(null)
      dispatch({ type: 'DELETE_BOARD', boardId })
    },
    [],
  )

  const canDeleteBoard = workspace.boards.length > 1

  return (
    <div className="flex min-h-screen bg-[#F5F7F3] text-[#172720]">
      <Sidebar
        boards={workspace.boards}
        activeBoardId={activeBoard.id}
        onSelectBoard={(boardId) => dispatch({ type: 'SELECT_BOARD', boardId })}
        onCreateBoard={(name) => dispatch({ type: 'CREATE_BOARD', name })}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-[#DCE4DB] bg-white px-4 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open board navigation"
                className="rounded-xl border border-[#DCE4DB] p-2 text-[#172720] hover:bg-[#EDF1EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F] lg:hidden"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="flex min-w-0 items-center gap-2">
                <h1 className="truncate text-xl font-semibold tracking-tight text-[#172720]">
                  {activeBoard.name}
                </h1>
                <button
                  type="button"
                  onClick={() => setRenameBoardOpen(true)}
                  aria-label={`Rename ${activeBoard.name} board`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-transparent px-2 py-1 text-xs font-medium text-[#52645A] transition-colors hover:border-[#DCE4DB] hover:bg-[#F5F7F3] hover:text-[#172720] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Rename</span>
                </button>
                <button
                  type="button"
                  disabled={!canDeleteBoard}
                  onClick={() => setDeleteBoardOpen(true)}
                  title={
                    canDeleteBoard
                      ? `Delete ${activeBoard.name} board`
                      : 'At least one board is required'
                  }
                  aria-label={
                    canDeleteBoard
                      ? `Delete ${activeBoard.name} board`
                      : `Cannot delete the only board`
                  }
                  className={`inline-flex shrink-0 items-center gap-1 rounded-lg border border-transparent px-2 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8A302D] ${
                    canDeleteBoard
                      ? 'text-[#52645A] hover:border-[#F0C8C6] hover:bg-[#FDF4F4] hover:text-[#8A302D]'
                      : 'cursor-not-allowed text-[#A8B6AD]'
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Delete</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAddListOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE4DB] bg-white px-3.5 py-2 text-sm font-medium text-[#172720] transition-colors hover:bg-[#EDF1EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add list</span>
              </button>

              <button
                type="button"
                onClick={() => void handleSummarizeBoard()}
                disabled={currentSummaryState.status === 'loading'}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#24624F] px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#1D5141] disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F] focus-visible:ring-offset-2"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>
                  {currentSummaryState.status === 'loading'
                    ? 'Summarizing...'
                    : 'Summarize board'}
                </span>
              </button>
            </div>
          </div>
        </header>

        {storageWarning ? (
          <div
            role="alert"
            className="mx-4 mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#EFE0BC] bg-[#F9EBCB] px-4 py-2.5 text-sm text-[#704B0D] sm:mx-6"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{storageWarning}</span>
            </div>
            <button
              type="button"
              onClick={() => setStorageWarning(null)}
              className="shrink-0 text-xs font-semibold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        <main className="flex flex-1 flex-col gap-6 p-4 sm:p-6 lg:flex-row lg:items-start">
          <div className="board-scroll min-w-0 flex-1 overflow-x-auto pb-3">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCorners}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDragEnd={handleDragEnd}
              onDragCancel={handleDragCancel}
            >
              <div className="flex items-start gap-4">
                {activeBoard.lists.map((list) => (
                  <KanbanColumn
                    key={list.id}
                    list={list}
                    isDraggingAnyCard={activeDragCardId !== null}
                    onAddCard={(listId, payload) =>
                      dispatch({
                        type: 'ADD_CARD',
                        boardId: activeBoard.id,
                        listId,
                        ...payload,
                      })
                    }
                    onOpenCard={(card) => setEditingCardId(card.id)}
                    onRenameList={(listId, name) =>
                      dispatch({
                        type: 'RENAME_LIST',
                        boardId: activeBoard.id,
                        listId,
                        name,
                      })
                    }
                    onDeleteList={(listId) =>
                      dispatch({
                        type: 'DELETE_LIST',
                        boardId: activeBoard.id,
                        listId,
                      })
                    }
                  />
                ))}

                <button
                  type="button"
                  onClick={() => setAddListOpen(true)}
                  className="flex w-[280px] shrink-0 items-center justify-center gap-2 rounded-xl border border-dashed border-[#C7D3C7] bg-[#EDF1EC]/65 px-4 py-6 text-sm font-medium text-[#52645A] transition-colors hover:border-[#24624F] hover:bg-[#EDF1EC] hover:text-[#172720] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add another list</span>
                </button>
              </div>

              <DragOverlay>
                {activeDragCard ? (
                  <div className="w-[268px]">
                    <KanbanCardBody card={activeDragCard} isOverlay />
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          </div>

          <SummaryPanel
            boardName={activeBoard.name}
            liveCounts={liveCounts}
            state={currentSummaryState}
            onGenerate={() => void handleSummarizeBoard()}
          />
        </main>
      </div>

      <CardEditorModal
        card={editingLocation?.card ?? null}
        currentListId={editingLocation?.list.id ?? ''}
        lists={activeBoard.lists}
        onClose={() => setEditingCardId(null)}
        onSave={(payload) =>
          dispatch({
            type: 'UPDATE_CARD',
            boardId: activeBoard.id,
            cardId: payload.cardId,
            title: payload.title,
            description: payload.description,
            priority: payload.priority as CardPriority | undefined,
            targetListId: payload.targetListId,
          })
        }
        onDelete={(cardId) =>
          dispatch({
            type: 'DELETE_CARD',
            boardId: activeBoard.id,
            cardId,
          })
        }
      />

      <RenameBoardModal
        open={renameBoardOpen}
        currentName={activeBoard.name}
        onClose={() => setRenameBoardOpen(false)}
        onSave={(name) =>
          dispatch({
            type: 'RENAME_BOARD',
            boardId: activeBoard.id,
            name,
          })
        }
      />

      <DeleteBoardModal
        open={deleteBoardOpen}
        boardName={activeBoard.name}
        onClose={() => setDeleteBoardOpen(false)}
        onConfirm={() => handleDeleteBoard(activeBoard.id)}
      />

      <AddListModal
        open={addListOpen}
        onClose={() => setAddListOpen(false)}
        onAdd={(name: string, status: WorkflowStatus) =>
          dispatch({
            type: 'ADD_LIST',
            boardId: activeBoard.id,
            name,
            status,
          })
        }
      />
    </div>
  )
}

export default App
