import { pageTitle, subtitle } from '../ui'

/** Page title + subtitle, with an optional action (e.g. a link) on the right */
export default function PageHeader({ title, description, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className={pageTitle}>{title}</h1>
        {description && <p className={subtitle}>{description}</p>}
      </div>
      {action}
    </div>
  )
}
