import { useEffect, useRef, useState } from 'react'
import { MoreHorizontal } from 'lucide-react'

export interface ActionMenuItem {
  label: string
  onSelect: () => void
  disabled?: boolean
  disabledHint?: string
  danger?: boolean
}

interface ActionMenuProps {
  buttonLabel: string
  items: ActionMenuItem[]
  tone?: 'dark' | 'light'
  align?: 'left' | 'right'
}

export function ActionMenu({
  buttonLabel,
  items,
  tone = 'light',
  align = 'right',
}: ActionMenuProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const triggerClass =
    tone === 'dark'
      ? 'rounded-lg p-1.5 text-white/85 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white'
      : 'rounded-lg p-1.5 text-[#52645A] transition-colors hover:bg-white hover:text-[#172720] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F]'

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        ref={triggerRef}
        type="button"
        aria-label={buttonLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={triggerClass}
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="menu"
          className={`absolute top-full z-30 mt-1.5 min-w-[176px] rounded-xl border border-[#DCE4DB] bg-white p-1.5 text-[#172720] shadow-lg ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              title={item.disabled ? item.disabledHint : undefined}
              onClick={() => {
                if (item.disabled) return
                setOpen(false)
                item.onSelect()
              }}
              className={`flex w-full flex-col rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24624F] ${
                item.disabled
                  ? 'cursor-not-allowed text-[#9AA8A0]'
                  : item.danger
                    ? 'text-[#8A302D] hover:bg-[#F9E3E2]/70'
                    : 'text-[#172720] hover:bg-[#EDF1EC]'
              }`}
            >
              <span>{item.label}</span>
              {item.disabled && item.disabledHint ? (
                <span className="mt-0.5 text-[10px] font-normal text-[#7B8B82]">
                  {item.disabledHint}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
