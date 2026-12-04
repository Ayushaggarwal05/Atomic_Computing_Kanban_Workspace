import { Component, type ReactNode } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { STORAGE_KEY } from '../utils/storage'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  private handleReload = () => {
    window.location.reload()
  }

  private handleResetAndReload = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Ignore storage failures during recovery.
    }
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7F3] p-6 text-[#172720]">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-[#DCE4DB] bg-white p-6 shadow-sm"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F9E3E2] text-[#8A302D]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-base font-semibold text-[#172720]">
                Something went wrong in Launchboard
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-[#52645A]">
                An unexpected error interrupted the view. Reloading usually
                recovers your saved workspace without data loss.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#24624F] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D5141] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Reload Launchboard</span>
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="rounded-xl border border-[#DCE4DB] bg-white px-4 py-2 text-sm font-medium text-[#52645A] hover:bg-[#EDF1EC] hover:text-[#172720] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]"
            >
              Reset local workspace
            </button>
          </div>
        </div>
      </div>
    )
  }
}
