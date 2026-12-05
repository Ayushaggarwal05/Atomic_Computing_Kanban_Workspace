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
import { AlertTriangle, Plus } from 'lucide-react'
import { summarizeBoard, warmUpSummaryService } from './api/summary'
import {
  AddListModal,
  DeleteBoardModal,
  RenameBoardModal,
} from './components/BoardAndListDialogs'
import { BoardHeader } from './components/BoardHeader'
import { CardEditorModal } from './components/CardEditorModal'
import { KanbanCardBody } from './components/KanbanCard'
import { KanbanColumn } from './components/KanbanColumn'
import { Sidebar, type PersistenceStatus } from './components/Sidebar'
import { SummaryDrawer, type SummaryPanelState } from './components/SummaryPanel'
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
  | { status: 'loading'; retryAttempt?: number; maxAttempts?: number }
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
  const [persistenceStatus, setPersistenceStatus] =
    useState<PersistenceStatus>(
      initialLoad.storageAvailable ? 'pending' : 'error',
    )

  useEffect(() => {
    // Runs only after initialLoad has restored any saved state.
    const result = saveWorkspaceToStorage(workspace)
    if (result.ok) {
      setPersistenceStatus('saved')
      setStorageWarning((prev) =>
        prev && prev.includes('could not be saved') ? null : prev,
      )
    } else {
      setPersistenceStatus('error')
      setStorageWarning(result.error)
    }
  }, [workspace])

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
  const [summaryDrawerOpen, setSummaryDrawerOpen] = useState(false)
  const summarizeButtonRef = useRef<HTMLButtonElement>(null)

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
    if (import.meta.env.MODE !== 'test') {
      warmUpSummaryService()
    }
    const controllers = summaryControllersRef.current
    return () => {
      Object.values(controllers).forEach((controller) => controller.abort())
    }
  }, [])

  const currentSummaryState: SummaryPanelState = useMemo(() => {
    const entry = summaryMap[activeBoard.id]
    if (!entry || entry.status === 'idle') return { status: 'idle' }
    if (entry.status === 'loading') {
      return {
        status: 'loading',
        retryAttempt: entry.retryAttempt,
        maxAttempts: entry.maxAttempts,
      }
    }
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
        onRetry: (attempt, maxAttempts) => {
          if (controller.signal.aborted) return
          setSummaryMap((prev) => ({
            ...prev,
            [targetBoard.id]: {
              status: 'loading',
              retryAttempt: attempt,
              maxAttempts,
            },
          }))
        },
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

  const handleOpenAndSummarize = useCallback(() => {
    setSummaryDrawerOpen(true)
    if (
      currentSummaryState.status === 'idle' ||
      currentSummaryState.status === 'error' ||
      (currentSummaryState.status === 'success' && currentSummaryState.outdated)
    ) {
      void handleSummarizeBoard()
    }
  }, [currentSummaryState, handleSummarizeBoard])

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

  const handleDeleteBoard = useCallback((boardId: string) => {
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
    setSummaryDrawerOpen(false)
    dispatch({ type: 'DELETE_BOARD', boardId })
  }, [])

  const canDeleteBoard = workspace.boards.length > 1
  const fluidDesktopColumns = activeBoard.lists.length <= 3

  return (
    <div className="flex min-h-screen bg-[#F5F7F3] text-[#172720]">
      <Sidebar
        boards={workspace.boards}
        activeBoardId={activeBoard.id}
        onSelectBoard={(boardId) => dispatch({ type: 'SELECT_BOARD', boardId })}
        onCreateBoard={(name) => dispatch({ type: 'CREATE_BOARD', name })}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        persistenceStatus={persistenceStatus}
      />

      <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-6">
        <BoardHeader
          boardName={activeBoard.name}
          counts={liveCounts}
          canDeleteBoard={canDeleteBoard}
          isSummarizing={currentSummaryState.status === 'loading'}
          summarizeButtonRef={summarizeButtonRef}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onOpenRenameBoard={() => setRenameBoardOpen(true)}
          onOpenDeleteBoard={() => setDeleteBoardOpen(true)}
          onOpenAddList={() => setAddListOpen(true)}
          onSummarizeBoard={handleOpenAndSummarize}
        />

        {storageWarning ? (
          <div
            role="alert"
            className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#EFE0BC] bg-[#F9EBCB] px-4 py-2.5 text-sm text-[#704B0D]"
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

        <main className="mt-5 flex min-w-0 flex-1 flex-col">
          {activeBoard.lists.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#DCE4DB] bg-white/70 p-10 text-center">
              <p className="text-sm font-medium text-[#172720]">
                This board has no lists yet.
              </p>
              <p className="mt-1 text-xs text-[#52645A]">
                Add a column to start organizing cards.
              </p>
              <button
                type="button"
                onClick={() => setAddListOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#24624F] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D5141] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add list</span>
              </button>
            </div>
          ) : (
            <div className="board-scroll min-w-0 flex-1 overflow-x-auto pb-4">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCorners}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDragEnd={handleDragEnd}
                onDragCancel={handleDragCancel}
              >
                <div
                  className={
                    fluidDesktopColumns
                      ? 'flex items-start gap-4 md:grid md:grid-cols-3'
                      : 'flex items-start gap-4'
                  }
                >
                  {activeBoard.lists.map((list) => (
                    <KanbanColumn
                      key={list.id}
                      list={list}
                      fluidDesktop={fluidDesktopColumns}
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
          )}
        </main>
      </div>

      <SummaryDrawer
        open={summaryDrawerOpen}
        boardName={activeBoard.name}
        liveCounts={liveCounts}
        state={currentSummaryState}
        returnFocusRef={summarizeButtonRef}
        onClose={() => setSummaryDrawerOpen(false)}
        onGenerate={() => void handleSummarizeBoard()}
      />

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
