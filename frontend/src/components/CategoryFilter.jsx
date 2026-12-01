import { CATEGORIES } from '../constants'
import { chip } from '../ui'

/** Horizontal category chips; empty string means "All" */
export default function CategoryFilter({ value, onChange }) {
  const options = ['', ...CATEGORIES]

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((cat) => (
        <button
          key={cat || 'all'}
          type="button"
          onClick={() => onChange(cat)}
          className={chip(value === cat)}
        >
          {cat || 'All'}
        </button>
      ))}
    </div>
  )
}
