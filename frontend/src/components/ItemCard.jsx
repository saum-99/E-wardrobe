import { Link } from 'react-router-dom'
import { imageUrl } from '../api'
import { btnText, card, thumbImg } from '../ui'

/** One wardrobe item: photo + metadata + edit/delete */
export default function ItemCard({ item, onDelete, deleting = false }) {
  const tags = (item.style_tags || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)

  const colors = [item.primary_color, item.secondary_color]
    .filter(Boolean)
    .join(' / ')

  return (
    <article className={`flex min-w-0 flex-col overflow-hidden ${card}`}>
      <div className="aspect-[3/4] bg-mist">
        <img
          src={imageUrl(item.image_path)}
          alt={item.subcategory || item.category}
          className={thumbImg}
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold capitalize text-ink">
            {item.category}
            {item.subcategory ? (
              <span className="font-body font-normal text-stone"> · {item.subcategory}</span>
            ) : null}
          </p>
          {colors ? <p className="truncate text-xs capitalize text-stone">{colors}</p> : null}
          {item.pattern ? (
            <p className="truncate text-xs capitalize text-stone">{item.pattern}</p>
          ) : null}
        </div>
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {tags.map((tag) => (
              <span
                key={tag}
                className="rounded bg-mist px-1.5 py-0.5 text-[11px] capitalize text-stone"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
        {/* Full-width action row: easy to tap on a 2-column phone grid */}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-ink/5 pt-1">
          <Link to={`/edit/${item.id}`} className={`${btnText} -ml-2 text-olive`}>
            Edit
          </Link>
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            disabled={deleting}
            className={`${btnText} -mr-2 text-stone hover:text-red-700`}
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </article>
  )
}
