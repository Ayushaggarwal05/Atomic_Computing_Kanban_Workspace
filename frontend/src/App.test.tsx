import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { SummaryApiError, summarizeBoard, warmUpSummaryService } from './api/summary'
import { ErrorBoundary } from './components/ErrorBoundary'
import { SummaryDrawer } from './components/SummaryPanel'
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

  it('opens straight to Website Launch with closed summary drawer, progress bar, and confirmed save indicator', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { name: 'Website Launch' }),
    ).toBeInTheDocument()
    expect(screen.getByText('1 of 4 cards done')).toBeInTheDocument()
    expect(
      screen.getByRole('progressbar', { name: 'Board completion' }),
    ).toHaveAttribute('aria-valuenow', '25')
    expect(screen.getByText('Saved on this device')).toBeInTheDocument()

    // Summary drawer stays closed on initial load
    expect(
      screen.queryByRole('dialog', { name: 'AI Summary' }),
    ).not.toBeInTheDocument()

    expect(screen.getByText('Review mobile navigation')).toBeInTheDocument()
    expect(screen.getByText('Build pricing section')).toBeInTheDocument()
    expect(screen.getByText('Connect contact form')).toBeInTheDocument()
    expect(screen.getByText('Approve homepage copy')).toBeInTheDocument()
  })

  it('creates a card, moves it via the editor, updates progress, and persists across refresh', async () => {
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
    expect(screen.getByText('1 of 5 cards done')).toBeInTheDocument()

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
    expect(screen.getByText('2 of 5 cards done')).toBeInTheDocument()
    expect(
      screen.getByRole('progressbar', { name: 'Board completion' }),
    ).toHaveAttribute('aria-valuenow', '40')

    // Unmount and remount to simulate browser refresh
    unmount()
    render(<App />)

    const reloadedDone = screen.getByRole('region', { name: 'Done list' })
    expect(
      within(reloadedDone).getByText('Verify analytics events'),
    ).toBeInTheDocument()
    expect(screen.getByText('2 of 5 cards done')).toBeInTheDocument()
    expect(screen.getAllByText('Verify analytics events')).toHaveLength(1)
  })

  it('supports board creation, board switching, custom list status, and rename preserving status', async () => {
    const user = userEvent.setup()
    render(<App />)

    // Create a new empty board (progress starts at 0%)
    await user.click(screen.getByRole('button', { name: /new board/i }))
    await user.type(screen.getByLabelText('Board name'), 'Q2 Marketing')
    await user.click(screen.getByRole('button', { name: 'Create board' }))

    expect(
      screen.getByRole('heading', { name: 'Q2 Marketing' }),
    ).toBeInTheDocument()
    expect(screen.getByText('0 of 0 cards done')).toBeInTheDocument()
    expect(
      screen.getByRole('progressbar', { name: 'Board completion' }),
    ).toHaveAttribute('aria-valuenow', '0')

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
    expect(within(shippedList).getByText('Status: Done')).toBeInTheDocument()

    await user.click(
      within(shippedList).getByRole('button', { name: 'Actions for Shipped list' }),
    )
    await user.click(screen.getByRole('menuitem', { name: 'Rename list' }))

    const renameInput = within(shippedList).getByLabelText('List name')
    await user.clear(renameInput)
    await user.type(renameInput, 'Released')
    await user.click(
      within(shippedList).getByRole('button', { name: 'Save list name' }),
    )

    const releasedList = screen.getByRole('region', { name: 'Released list' })
    expect(within(releasedList).getByText('Status: Done')).toBeInTheDocument()

    // Add a card to the renamed Done list and verify progress counts it as done
    await user.click(within(releasedList).getByRole('button', { name: /add card/i }))
    await user.type(
      within(releasedList).getByLabelText(/card title/i),
      'Launch announcement',
    )
    await user.click(within(releasedList).getByRole('button', { name: /^add card$/i }))
    expect(screen.getByText('1 of 1 cards done')).toBeInTheDocument()

    // Delete card, then delete empty list via ellipsis menu
    await user.click(
      screen.getByRole('button', { name: 'Edit card Launch announcement' }),
    )
    await user.click(
      within(screen.getByRole('dialog', { name: 'Edit card' })).getByRole(
        'button',
        { name: 'Delete card' },
      ),
    )
    await user.click(
      within(releasedList).getByRole('button', {
        name: 'Actions for Released list',
      }),
    )
    await user.click(screen.getByRole('menuitem', { name: 'Delete list' }))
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

    const reordered = moveCardInLists(board.lists, {
      cardId: 'card-connect-contact',
      targetListId: 'list-in-progress',
      targetIndex: 0,
    })
    expect(reordered[1]!.cards.map((c) => c.id)).toEqual([
      'card-connect-contact',
      'card-build-pricing',
    ])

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

  it('recovers from malformed storage and never claims saved when localStorage write fails', () => {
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

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })

    render(<App />)
    expect(screen.queryByText('Saved on this device')).not.toBeInTheDocument()
    expect(screen.getByText('Not saved to device storage')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(
      /could not be saved to browser storage/i,
    )
  })

  it('opens summary drawer on click, handles retry and outdated states, and restores focus on close', async () => {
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
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          counts: { total: 5, todo: 2, in_progress: 2, done: 1 },
          completed: ['Approve homepage copy'],
          in_progress: ['Build pricing section', 'Connect contact form'],
          next_steps: ['Review mobile navigation', 'Verify analytics events'],
        }),
      })

    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    const summarizeButton = screen.getByRole('button', {
      name: 'Summarize board',
    })
    await user.click(summarizeButton)

    const drawer = await screen.findByRole('dialog', { name: 'AI Summary' })
    expect(within(drawer).getByRole('alert')).toHaveTextContent(
      'AI summary service is not configured.',
    )

    await user.click(within(drawer).getByRole('button', { name: 'Try again' }))
    expect(
      await within(drawer).findByText('Approve homepage copy'),
    ).toBeInTheDocument()

    // Closing the drawer returns keyboard focus to the Summarize board button
    await user.click(
      within(drawer).getByRole('button', { name: 'Close AI summary drawer' }),
    )
    expect(
      screen.queryByRole('dialog', { name: 'AI Summary' }),
    ).not.toBeInTheDocument()
    expect(summarizeButton).toHaveFocus()

    // Mutate board and confirm clicking Summarize board regenerates with updated counts
    const todoColumn = screen.getByRole('region', { name: 'To Do list' })
    await user.click(within(todoColumn).getByRole('button', { name: /add card/i }))
    await user.type(
      within(todoColumn).getByLabelText(/card title/i),
      'Verify analytics events',
    )
    await user.click(within(todoColumn).getByRole('button', { name: /^add card$/i }))

    await user.click(summarizeButton)
    const reopenedDrawer = await screen.findByRole('dialog', {
      name: 'AI Summary',
    })
    expect(
      await within(reopenedDrawer).findByText('Verify analytics events'),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('renames board via ellipsis menu, deletes cards, guards list deletion, and restores modal focus', async () => {
    const user = userEvent.setup()
    render(<App />)

    const menuButton = screen.getByRole('button', {
      name: 'Board actions for Website Launch',
    })
    await user.click(menuButton)
    await user.click(screen.getByRole('menuitem', { name: 'Rename board' }))

    const renameDialog = screen.getByRole('dialog', { name: 'Rename board' })
    const boardInput = within(renameDialog).getByLabelText('Board name')
    await user.clear(boardInput)
    await user.click(within(renameDialog).getByRole('button', { name: 'Save name' }))
    expect(within(renameDialog).getByRole('alert')).toHaveTextContent(
      'Board name cannot be blank.',
    )

    await user.clear(boardInput)
    await user.type(boardInput, 'Website Launch v2')
    await user.click(within(renameDialog).getByRole('button', { name: 'Save name' }))
    expect(
      screen.getByRole('heading', { name: 'Website Launch v2' }),
    ).toBeInTheDocument()

    // Non-empty list delete option is disabled until its card is removed
    const todoColumn = screen.getByRole('region', { name: 'To Do list' })
    await user.click(
      within(todoColumn).getByRole('button', { name: 'Actions for To Do list' }),
    )
    expect(
      screen.getByRole('menuitem', { name: /Delete list/i }),
    ).toBeDisabled()
    await user.keyboard('{Escape}')

    // Dedicated drag handle exists on cards
    expect(
      screen.getByRole('button', { name: 'Drag Review mobile navigation' }),
    ).toBeInTheDocument()

    const editBtn = screen.getByRole('button', {
      name: 'Edit card Review mobile navigation',
    })
    await user.click(editBtn)
    await user.keyboard('{Escape}')
    expect(editBtn).toHaveFocus()

    await user.click(editBtn)
    const editDialog = screen.getByRole('dialog', { name: 'Edit card' })
    await user.click(within(editDialog).getByRole('button', { name: 'Delete card' }))
    expect(
      screen.queryByText('Review mobile navigation'),
    ).not.toBeInTheDocument()

    await user.click(
      within(todoColumn).getByRole('button', { name: 'Actions for To Do list' }),
    )
    expect(
      screen.getByRole('menuitem', { name: /Delete list/i }),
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

  it('isolates in-flight summaries per board so switching boards never leaks results', async () => {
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

    await user.click(screen.getByRole('button', { name: 'Summarize board' }))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const drawer = await screen.findByRole('dialog', { name: 'AI Summary' })
    expect(
      within(drawer).getByText('Summarizing board cards...'),
    ).toBeInTheDocument()

    await user.click(
      within(drawer).getByRole('button', { name: 'Close AI summary drawer' }),
    )

    // Switch to a new board while Board A request is in flight
    await user.click(screen.getByRole('button', { name: /new board/i }))
    await user.type(screen.getByLabelText('Board name'), 'Mobile App')
    await user.click(screen.getByRole('button', { name: 'Create board' }))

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

    // Switch back to Website Launch and open summary drawer (no duplicate call needed)
    await user.click(screen.getByRole('button', { name: /Website Launch/i }))
    await user.click(screen.getByRole('button', { name: 'Summarize board' }))

    const summaryDrawer = await screen.findByRole('dialog', {
      name: 'AI Summary',
    })
    expect(
      await within(summaryDrawer).findByText('Approve homepage copy'),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('renders outdated banner inside SummaryDrawer and triggers update on click', async () => {
    const user = userEvent.setup()
    const onGenerate = vi.fn()
    const returnFocusRef = { current: null }

    render(
      <SummaryDrawer
        open
        boardName="Website Launch"
        liveCounts={{ total: 5, todo: 2, in_progress: 2, done: 1 }}
        state={{
          status: 'success',
          outdated: true,
          data: {
            counts: { total: 4, todo: 1, in_progress: 2, done: 1 },
            completed: ['Approve homepage copy'],
            in_progress: ['Build pricing section', 'Connect contact form'],
            next_steps: ['Review mobile navigation'],
          },
        }}
        returnFocusRef={returnFocusRef}
        onClose={vi.fn()}
        onGenerate={onGenerate}
      />,
    )

    expect(
      screen.getByText('Board changed since this summary ran.'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Update' }))
    expect(onGenerate).toHaveBeenCalledTimes(1)
  })

  it('allows deleting a board via header ellipsis menu when multiple boards exist', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<App />)

    await user.click(
      screen.getByRole('button', { name: 'Board actions for Website Launch' }),
    )
    expect(
      screen.getByRole('menuitem', { name: /Delete board/i }),
    ).toBeDisabled()
    await user.keyboard('{Escape}')

    // Create a second board
    await user.click(screen.getByRole('button', { name: /new board/i }))
    await user.type(screen.getByLabelText('Board name'), 'Temp Sprint')
    await user.click(screen.getByRole('button', { name: 'Create board' }))

    expect(
      screen.getByRole('heading', { name: 'Temp Sprint' }),
    ).toBeInTheDocument()

    // Delete the second board through header ellipsis menu + confirmation modal
    await user.click(
      screen.getByRole('button', { name: 'Board actions for Temp Sprint' }),
    )
    await user.click(screen.getByRole('menuitem', { name: 'Delete board' }))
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
  })

  it('maps non-JSON upstream errors and client timeouts to friendly messages', async () => {
    const board = createSeedWorkspace().boards[0]!

    await expect(
      summarizeBoard(board, {
        maxRetries: 0,
        fetcher: async () =>
          new Response('<html>502 Bad Gateway</html>', { status: 502 }),
      }),
    ).rejects.toThrow(SummaryApiError)

    await expect(
      summarizeBoard(board, {
        maxRetries: 0,
        fetcher: async () =>
          new Response('<html>502 Bad Gateway</html>', { status: 502 }),
      }),
    ).rejects.toThrow(/invalid or unavailable response/i)

    await expect(
      summarizeBoard(board, {
        maxRetries: 0,
        timeoutMs: 15,
        fetcher: (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(new DOMException('Aborted', 'AbortError'))
            })
          }),
      }),
    ).rejects.toThrow(/timed out/i)
  })

  it('automatically retries once on transient cold-start errors and updates loading message', async () => {
    const board = createSeedWorkspace().boards[0]!
    const onRetry = vi.fn()
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response('<html>502</html>', { status: 502 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            counts: { total: 4, todo: 1, in_progress: 2, done: 1 },
            completed: ['Approved homepage copy'],
            in_progress: ['Building pricing and contact form'],
            next_steps: ['Review mobile navigation'],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )

    const result = await summarizeBoard(board, {
      fetcher,
      retryDelayMs: 10,
      onRetry,
    })

    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(onRetry).toHaveBeenCalledWith(2, 2)
    expect(result.completed).toEqual(['Approved homepage copy'])

    render(
      <SummaryDrawer
        open
        boardName="Website Launch"
        liveCounts={{ total: 4, todo: 1, in_progress: 2, done: 1 }}
        state={{ status: 'loading', retryAttempt: 2, maxAttempts: 2 }}
        returnFocusRef={{ current: null }}
        onClose={vi.fn()}
        onGenerate={vi.fn()}
      />,
    )

    expect(
      screen.getByText('Still working — retrying automatically...'),
    ).toBeInTheDocument()
    expect(screen.getByText(/attempt 2 of 2/i)).toBeInTheDocument()
  })

  it('renders a recovery UI inside ErrorBoundary when a render error occurs', () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    function ExplodingChild(): JSX.Element {
      throw new Error('boom')
    }

    render(
      <ErrorBoundary>
        <ExplodingChild />
      </ErrorBoundary>,
    )

    expect(
      screen.getByRole('heading', { name: 'Something went wrong in Launchboard' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Reload Launchboard' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Reset local workspace' }),
    ).toBeInTheDocument()

    consoleErrorSpy.mockRestore()
  })

  it('silently warms up the summary service health endpoint without throwing on error', async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(new Error('offline'))
    warmUpSummaryService({
      fetcher,
      baseUrl: 'https://atomic-comp-backend.onrender.com/',
    })
    expect(fetcher).toHaveBeenCalledWith(
      'https://atomic-comp-backend.onrender.com/health',
      { cache: 'no-store' },
    )
    await Promise.resolve()
  })

  it('invokes fetch without binding `this` to an options object (avoids Illegal invocation)', async () => {
    const board = createSeedWorkspace().boards[0]!
    function strictFetch(this: unknown): Promise<Response> {
      if (this !== undefined && this !== globalThis) {
        throw new TypeError(
          "Failed to execute 'fetch' on 'Window': Illegal invocation",
        )
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            counts: { total: 4, todo: 1, in_progress: 2, done: 1 },
            completed: ['Approved homepage copy'],
            in_progress: ['Building pricing section'],
            next_steps: ['Review mobile navigation'],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
    }

    const result = await summarizeBoard(board, {
      fetcher: strictFetch as typeof fetch,
    })
    expect(result.counts.total).toBe(4)
  })
})
