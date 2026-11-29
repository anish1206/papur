export interface ToastMessage {
  id: string
  text: string
  tone: 'info' | 'error' | 'success'
}

export function ToastList({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[]
  onDismiss: (id: string) => void
}) {
  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`bg-surface rounded-xl elevation-2 px-4 py-3 border flex items-start justify-between gap-3 type-body-sm ${
            toast.tone === 'error'
              ? 'border-accent-orange text-ink'
              : toast.tone === 'success'
                ? 'border-accent-green text-ink'
                : 'border-hairline text-ink'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="text-ink-muted hover:text-ink type-caption cursor-pointer"
          >
            Close
          </button>
        </div>
      ))}
    </div>
  )
}
