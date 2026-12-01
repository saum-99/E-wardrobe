/** Friendly placeholder when there is nothing to show yet */
export default function EmptyState({ title, children, action, className = '' }) {
  return (
    <div
      className={`rounded-lg border border-dashed border-ink/15 bg-white/50 px-4 py-8 text-center ${className}`}
    >
      {title && <p className="font-display text-base font-semibold text-ink">{title}</p>}
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-stone">{children}</p>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  )
}
