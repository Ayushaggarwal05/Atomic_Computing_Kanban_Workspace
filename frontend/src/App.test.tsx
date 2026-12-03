import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { createSeedWorkspace } from './data/seed'
import { moveCardInLists, workspaceReducer } from './state/workspaceReducer'
import {
  STORAGE_KEY,
  loadWorkspaceFromStorage,
  saveWorkspaceToStorage,
} from './utils/storage'

describe('Launchboard workspace', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('opens straight to the seeded Website Launch board', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { name: 'Website Launch' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Review mobile navigation')).toBeInTheDocument()
    expect(screen.getByText('Build pricing section')).toBeInTheDocument()
    expect(screen.getByText('Connect contact form')).toBeInTheDocument()
    expect(screen.getByText('Approve homepage copy')).toBeInTheDocument()
  })

  it('creates a card, moves it via the editor, and persists across refresh', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<App />)

    const todoColumn = screen.getByRole('region', { name: 'To Do list' })
    await user.click(within(todoColumn).getByRole('button', { name: /add card/i }))

    const titleInput = within(todoColumn).getByLabelText(/card title/i)
    await user.click(within(todoColumn).getByRole('button', { name: /^add card$/i }))
    expect(within(todoColumn).getByRole('alert')).toHaveTextContent(
      'Card title is required.',
    )

    await user.type(titleInput, 'Verify analytics events')
    await user.click(within(todoColumn).getByRole('button', { name: /^add card$/i }))

    expect(
      within(todoColumn).getByText('Verify analytics events'),
    ).toBeInTheDocument()

    // Open card editor and move it to Done using the keyboard/touch Move to list control
    await user.click(
      screen.getByRole('button', { name: 'Edit card Verify analytics events' }),
    )
    const dialog = screen.getByRole('dialog', { name: 'Edit card' })
    await user.selectOptions(within(dialog).getByLabelText('Move to list'), 'list-done')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    const doneColumn = screen.getByRole('region', { name: 'Done list' })
    expect(within(doneColumn).getByText('Verify analytics events')).toBeInTheDocument()
    expect(screen.getAllByText('Verify analytics events')).toHaveLength(1)

    // Unmount and remount to simulate browser refresh
    unmount()
    render(<App />)

    const reloadedDone = screen.getByRole('region', { name: 'Done list' })
    expect(
      within(reloadedDone).getByText('Verify analytics events'),
    ).toBeInTheDocument()
    expect(screen.getAllByText('Verify analytics events')).toHaveLength(1)
  })

  it('supports board creation, board switching, custom list status, and rename preserving status', async () => {
    const user = userEvent.setup()
    render(<App />)

    // Create a new board
    await user.click(screen.getByRole('button', { name: /new board/i }))
    await user.type(screen.getByLabelText('Board name'), 'Q2 Marketing')
    await user.click(screen.getByRole('button', { name: 'Create board' }))

    expect(
      screen.getByRole('heading', { name: 'Q2 Marketing' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'To Do list' })).toBeInTheDocument()
    expect(
      screen.getByRole('region', { name: 'In Progress list' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Done list' })).toBeInTheDocument()

    // Add a custom Done list named Shipped, then rename it and confirm Done status remains
    await user.click(screen.getByRole('button', { name: 'Add list' }))
    const addDialog = screen.getByRole('dialog', { name: 'Add list' })
    await user.type(within(addDialog).getByLabelText('List name'), 'Shipped')
    await user.selectOptions(
      within(addDialog).getByLabelText('Workflow status'),
      'done',
    )
    await user.click(within(addDialog).getByRole('button', { name: 'Create list' }))

    const shippedList = screen.getByRole('region', { name: 'Shipped list' })
    expect(within(shippedList).getByText('Done')).toBeInTheDocument()

    await user.click(
      within(shippedList).getByRole('button', { name: 'Rename Shipped list' }),
    )
    const renameInput = within(shippedList).getByLabelText('List name')
    await user.clear(renameInput)
    await user.type(renameInput, 'Released')
    await user.click(
      within(shippedList).getByRole('button', { name: 'Save list name' }),
    )

    const releasedList = screen.getByRole('region', { name: 'Released list' })
    expect(within(releasedList).getByText('Done')).toBeInTheDocument()

    // Delete empty list
    await user.click(
      within(releasedList).getByRole('button', { name: 'Delete Released list' }),
    )
    expect(
      screen.queryByRole('region', { name: 'Released list' }),
    ).not.toBeInTheDocument()

    // Switch back to Website Launch
    await user.click(screen.getByRole('button', { name: /Website Launch/i }))
    expect(
      screen.getByRole('heading', { name: 'Website Launch' }),
    ).toBeInTheDocument()
  })

  it('handles reordering within a list and moving into an empty list via shared move operation', () => {
    const seed = createSeedWorkspace()
    const board = seed.boards[0]!

    // Reorder within In Progress
    const reordered = moveCardInLists(board.lists, {
      cardId: 'card-connect-contact',
      targetListId: 'list-in-progress',
      targetIndex: 0,
    })
    expect(reordered[1]!.cards.map((c) => c.id)).toEqual([
      'card-connect-contact',
      'card-build-pricing',
    ])

    // Add an empty list and move a card into it
    const withEmpty = workspaceReducer(seed, {
      type: 'ADD_LIST',
      boardId: board.id,
      name: 'QA Queue',
      status: 'todo',
    })
    const emptyListId = withEmpty.boards[0]!.lists[3]!.id
    const moved = workspaceReducer(withEmpty, {
      type: 'MOVE_CARD',
      boardId: board.id,
      cardId: 'card-build-pricing',
      targetListId: emptyListId,
      targetIndex: 0,
    })

    const allCardIds = moved.boards[0]!.lists.flatMap((l) =>
      l.cards.map((c) => c.id),
    )
    expect(allCardIds.filter((id) => id === 'card-build-pricing')).toHaveLength(1)
    expect(moved.boards[0]!.lists[3]!.cards[0]!.id).toBe('card-build-pricing')
  })

  it('recovers gracefully from malformed storage and reports write failures', () => {
    window.localStorage.setItem(STORAGE_KEY, '{broken json')
    const loaded = loadWorkspaceFromStorage()
    expect(loaded.workspace.boards[0]!.name).toBe('Website Launch')
    expect(loaded.notice).toMatch(/malformed/i)

    const failedWrite = saveWorkspaceToStorage(loaded.workspace, {
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    })
    expect(failedWrite.ok).toBe(false)
    expect(failedWrite.error).toMatch(/could not be saved/i)
  })

  it('displays summary success, outdated state, and error retry state using backend response shape', async () => {
    const user = userEvent.setup()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => ({
          error: 'missing_configuration',
          detail: 'AI summary service is not configured.',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          counts: { total: 4, todo: 1, in_progress: 2, done: 1 },
          completed: ['Approve homepage copy'],
          in_progress: ['Build pricing section', 'Connect contact form'],
          next_steps: ['Review mobile navigation'],
        }),
      })

    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Summarize board' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'AI summary service is not configured.',
    )

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    const summaryPanel = screen.getByRole('complementary', {
      name: 'AI board summary',
    })
    expect(
      await within(summaryPanel).findByText('Approve homepage copy'),
    ).toBeInTheDocument()

    // Mutate board and confirm summary becomes marked as outdated
    const todoColumn = screen.getByRole('region', { name: 'To Do list' })
    await user.click(within(todoColumn).getByRole('button', { name: /add card/i }))
    await user.type(
      within(todoColumn).getByLabelText(/card title/i),
      'Verify analytics events',
    )
    await user.click(within(todoColumn).getByRole('button', { name: /^add card$/i }))

    expect(
      within(summaryPanel).getByText('Board changed since this summary ran.'),
    ).toBeInTheDocument()
  })

  it('renames board, deletes cards, blocks non-empty list deletion, and restores modal focus', async () => {
    const user = userEvent.setup()
    render(<App />)

    // Rename board rejects blank and saves valid name
    const renameBtn = screen.getByRole('button', {
      name: 'Rename Website Launch board',
    })
    await user.click(renameBtn)
    const renameDialog = screen.getByRole('dialog', { name: 'Rename board' })
    const boardInput = within(renameDialog).getByLabelText('Board name')
    await user.clear(boardInput)
    await user.click(within(renameDialog).getByRole('button', { name: 'Save name' }))
    expect(within(renameDialog).getByRole('alert')).toHaveTextContent(
      'Board name cannot be blank.',
    )

    // Escape closes dialog and restores focus to trigger button
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(renameBtn).toHaveFocus()

    // Rename validly
    await user.click(renameBtn)
    const renameDialog2 = screen.getByRole('dialog', { name: 'Rename board' })
    const boardInput2 = within(renameDialog2).getByLabelText('Board name')
    await user.clear(boardInput2)
    await user.type(boardInput2, 'Website Launch v2')
    await user.click(within(renameDialog2).getByRole('button', { name: 'Save name' }))
    expect(
      screen.getByRole('heading', { name: 'Website Launch v2' }),
    ).toBeInTheDocument()

    // Non-empty list delete button is disabled, and becomes enabled after deleting its card
    const todoColumn = screen.getByRole('region', { name: 'To Do list' })
    expect(
      within(todoColumn).getByRole('button', {
        name: 'Cannot delete To Do while it contains cards',
      }),
    ).toBeDisabled()

    // Dedicated drag handle exists on cards
    expect(
      screen.getByRole('button', { name: 'Drag Review mobile navigation' }),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Edit card Review mobile navigation' }),
    )
    const editDialog = screen.getByRole('dialog', { name: 'Edit card' })
    await user.click(within(editDialog).getByRole('button', { name: 'Delete card' }))
    expect(
      screen.queryByText('Review mobile navigation'),
    ).not.toBeInTheDocument()

    expect(
      within(todoColumn).getByRole('button', { name: 'Delete To Do list' }),
    ).toBeEnabled()
  })

  it('restores original card placement when drag is cancelled', () => {
    const seed = createSeedWorkspace()
    const board = seed.boards[0]!

    const moved = workspaceReducer(seed, {
      type: 'MOVE_CARD',
      boardId: board.id,
      cardId: 'card-review-mobile-nav',
      targetListId: 'list-done',
      targetIndex: 0,
    })
    expect(moved.boards[0]!.lists[0]!.cards).toHaveLength(0)

    const restored = workspaceReducer(moved, {
      type: 'RESTORE_BOARD_LISTS',
      boardId: board.id,
      lists: board.lists,
    })
    expect(restored.boards[0]!.lists[0]!.cards.map((c) => c.id)).toEqual([
      'card-review-mobile-nav',
    ])
  })

  it('isolates in-flight summaries per board, prevents duplicate requests, and keeps board usable on error', async () => {
    const user = userEvent.setup()

    let resolveBoardARequest: ((value: unknown) => void) | null = null
    const fetchMock = vi.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveBoardARequest = resolve
        }),
    )
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    // Trigger summary on Website Launch (Board A)
    const summarizeBtn = screen.getByRole('button', { name: 'Summarize board' })
    await user.click(summarizeBtn)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(
      screen.getByRole('button', { name: 'Summarizing...' }),
    ).toBeDisabled()

    // Create and switch to Board B while Board A request is in flight
    await user.click(screen.getByRole('button', { name: /new board/i }))
    await user.type(screen.getByLabelText('Board name'), 'Mobile App')
    await user.click(screen.getByRole('button', { name: 'Create board' }))

    expect(
      screen.getByRole('heading', { name: 'Mobile App' }),
    ).toBeInTheDocument()

    // Resolve Board A's in-flight request now; Board B must NOT show Board A's summary
    resolveBoardARequest!({
      ok: true,
      status: 200,
      json: async () => ({
        counts: { total: 4, todo: 1, in_progress: 2, done: 1 },
        completed: ['Approve homepage copy'],
        in_progress: ['Build pricing section', 'Connect contact form'],
        next_steps: ['Review mobile navigation'],
      }),
    })

    const summaryPanel = screen.getByRole('complementary', {
      name: 'AI board summary',
    })
    expect(
      within(summaryPanel).queryByText('Approve homepage copy'),
    ).not.toBeInTheDocument()
    expect(
      within(summaryPanel).getByText(/This board has no cards yet/i),
    ).toBeInTheDocument()

    // Switch back to Website Launch and confirm its summary landed on the right board
    await user.click(screen.getByRole('button', { name: /Website Launch/i }))
    expect(
      await within(summaryPanel).findByText('Approve homepage copy'),
    ).toBeInTheDocument()
  })

  it('allows deleting a board when multiple boards exist and guards the last remaining board', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<App />)

    // Cannot delete the only board
    expect(
      screen.getByRole('button', { name: 'Cannot delete the only board' }),
    ).toBeDisabled()

    // Create a second board
    await user.click(screen.getByRole('button', { name: /new board/i }))
    await user.type(screen.getByLabelText('Board name'), 'Temp Sprint')
    await user.click(screen.getByRole('button', { name: 'Create board' }))

    expect(
      screen.getByRole('heading', { name: 'Temp Sprint' }),
    ).toBeInTheDocument()

    // Delete the second board through the confirmation modal
    await user.click(
      screen.getByRole('button', { name: 'Delete Temp Sprint board' }),
    )
    const confirmDialog = screen.getByRole('dialog', { name: 'Delete board' })
    await user.click(
      within(confirmDialog).getByRole('button', { name: 'Delete board' }),
    )

    expect(
      screen.getByRole('heading', { name: 'Website Launch' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Temp Sprint/i }),
    ).not.toBeInTheDocument()

    // Confirm deletion persists across refresh
    unmount()
    render(<App />)
    expect(
      screen.queryByRole('button', { name: /Temp Sprint/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Cannot delete the only board' }),
    ).toBeDisabled()
  })
})
