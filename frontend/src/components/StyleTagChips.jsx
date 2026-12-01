import { STYLE_TAGS } from '../constants'
import { chip } from '../ui'

/** Multi-select chips for style_tags (casual, office, …) */
export default function StyleTagChips({ selected, onChange }) {
  function toggle(tag) {
    if (selected.includes(tag)) {
      onChange(selected.filter((t) => t !== tag))
    } else {
      onChange([...selected, tag])
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {STYLE_TAGS.map((tag) => (
        <button
          key={tag}
          type="button"
          onClick={() => toggle(tag)}
          className={chip(selected.includes(tag))}
        >
          {tag}
        </button>
      ))}
    </div>
  )
}
