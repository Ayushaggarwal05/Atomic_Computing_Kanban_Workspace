import { useEffect, useState, type FormEvent } from 'react'
import type { WorkflowStatus } from '../types/workspace'
import { Modal } from './Modal'

interface RenameBoardModalProps {
  open: boolean
  currentName: string
  onClose: () => void
  onSave: (name: string) => void
}

export function RenameBoardModal({
  open,
  currentName,
  onClose,
  onSave,
}: RenameBoardModalProps) {
  const [name, setName] = useState(currentName)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setName(currentName)
    setError(null)
  }, [open, currentName])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Board name cannot be blank.')
      return
    }
    onSave(trimmed)
    onClose()
  }

  return (
    <Modal open={open} title="Rename board" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="rename-board-input"
            className="mb-1.5 block text-xs font-semibold text-[#172720]"
          >
            Board name
          </label>
          <input
            id="rename-board-input"
            type="text"
            maxLength={120}
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              if (error) setError(null)
            }}
            className="w-full rounded-xl border border-[#DCE4DB] px-3 py-2 text-sm text-[#172720] focus:border-[#24624F] focus:outline-none focus:ring-2 focus:ring-[#24624F]/20"
          />
          {error ? (
            <p role="alert" className="mt-1.5 text-xs text-[#8A302D]">
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#DCE4DB] bg-white px-4 py-2 text-sm font-medium text-[#52645A] hover:bg-[#EDF1EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#24624F] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D5141] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
          >
            Save name
          </button>
        </div>
      </form>
    </Modal>
  )
}

interface AddListModalProps {
  open: boolean
  onClose: () => void
  onAdd: (name: string, status: WorkflowStatus) => void
}

export function AddListModal({ open, onClose, onAdd }: AddListModalProps) {
  const [name, setName] = useState('')
  const [status, setStatus] = useState<WorkflowStatus>('todo')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setName('')
    setStatus('todo')
    setError(null)
  }, [open])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('List name cannot be blank.')
      return
    }
    onAdd(trimmed, status)
    onClose()
  }

  return (
    <Modal
      open={open}
      title="Add list"
      description="Create a new column and assign its workflow status for summary counts."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="add-list-name"
            className="mb-1.5 block text-xs font-semibold text-[#172720]"
          >
            List name
          </label>
          <input
            id="add-list-name"
            type="text"
            maxLength={120}
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              if (error) setError(null)
            }}
            placeholder="e.g. QA Review or Shipped"
            className="w-full rounded-xl border border-[#DCE4DB] px-3 py-2 text-sm text-[#172720] placeholder-[#829388] focus:border-[#24624F] focus:outline-none focus:ring-2 focus:ring-[#24624F]/20"
          />
          {error ? (
            <p role="alert" className="mt-1.5 text-xs text-[#8A302D]">
              {error}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="add-list-status"
            className="mb-1.5 block text-xs font-semibold text-[#172720]"
          >
            Workflow status
          </label>
          <select
            id="add-list-status"
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as WorkflowStatus)
            }
            className="w-full rounded-xl border border-[#DCE4DB] bg-white px-3 py-2 text-sm text-[#172720] focus:border-[#24624F] focus:outline-none focus:ring-2 focus:ring-[#24624F]/20"
          >
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="done">Done</option>
          </select>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#DCE4DB] bg-white px-4 py-2 text-sm font-medium text-[#52645A] hover:bg-[#EDF1EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#24624F] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D5141] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
          >
            Create list
          </button>
        </div>
      </form>
    </Modal>
  )
}

interface DeleteBoardModalProps {
  open: boolean
  boardName: string
  onClose: () => void
  onConfirm: () => void
}

export function DeleteBoardModal({
  open,
  boardName,
  onClose,
  onConfirm,
}: DeleteBoardModalProps) {
  return (
    <Modal
      open={open}
      title="Delete board"
      description={`Delete "${boardName}" and all of its lists and cards? This cannot be undone.`}
      onClose={onClose}
    >
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-[#DCE4DB] bg-white px-4 py-2 text-sm font-medium text-[#52645A] hover:bg-[#EDF1EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm()
            onClose()
          }}
          className="rounded-xl bg-[#8A302D] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#732623] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8A302D] focus-visible:ring-offset-2"
        >
          Delete board
        </button>
      </div>
    </Modal>
  )
}
