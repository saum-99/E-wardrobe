import { imageUrl } from '../api'
import { caption, card, thumb, thumbImg } from '../ui'

/**
 * One outfit: item photos side by side, the rationale, and optional
 * extra content (e.g. a Save or Delete button) passed as children.
 * Items may include a local `previewUrl` (used for an unsaved photo).
 */
export default function OutfitCard({ items, rationale, children }) {
  return (
    <article className={`min-w-0 p-3 ${card}`}>
      {/* Item photos side by side */}
      <div className="flex gap-2">
        {items.map((item) => (
          <div key={item.id} className="min-w-0 flex-1">
            <div className={thumb}>
              <img
                src={item.previewUrl || imageUrl(item.image_path)}
                alt={item.subcategory || item.category}
                className={thumbImg}
              />
            </div>
            <p className={caption}>{item.label || item.subcategory || item.category}</p>
          </div>
        ))}
      </div>
      {rationale && <p className="mt-3 text-sm text-ink">{rationale}</p>}
      {children}
    </article>
  )
}
