/** Red error text with an optional "Try again" button */
export default function ErrorMessage({ message, onRetry, retrying = false, className = '' }) {
  if (!message) return null
  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center gap-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200 ${className}`}
    >
      <span className="min-w-0 break-words">{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="min-h-[36px] rounded-md bg-white px-3 py-1.5 text-sm font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-100 disabled:opacity-60"
        >
          {retrying ? 'Retrying…' : 'Try again'}
        </button>
      )}
    </div>
  )
}
