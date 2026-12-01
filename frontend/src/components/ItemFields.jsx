import { CATEGORIES, PATTERNS } from '../constants'
import { input, label } from '../ui'
import StyleTagChips from './StyleTagChips'

/**
 * Item detail fields shared by Add item and Edit item.
 * values: { category, subcategory, primaryColor, secondaryColor, pattern, styleTags }
 * onChange(name, value) is called with one of those names.
 */
export default function ItemFields({ values, onChange, disabled = false }) {
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-5 border-0 p-0">
      <div>
        <label className={label} htmlFor="category">
          Category
        </label>
        <select
          id="category"
          value={values.category}
          onChange={(e) => onChange('category', e.target.value)}
          className={`${input} capitalize`}
          required
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className={label} htmlFor="subcategory">
          Subcategory
        </label>
        <input
          id="subcategory"
          value={values.subcategory}
          onChange={(e) => onChange('subcategory', e.target.value)}
          placeholder="e.g. t-shirt, sneakers"
          className={input}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <label className={label} htmlFor="primary_color">
            Primary color
          </label>
          <input
            id="primary_color"
            value={values.primaryColor}
            onChange={(e) => onChange('primaryColor', e.target.value)}
            className={input}
          />
        </div>
        <div className="min-w-0">
          <label className={label} htmlFor="secondary_color">
            Secondary color
          </label>
          <input
            id="secondary_color"
            value={values.secondaryColor}
            onChange={(e) => onChange('secondaryColor', e.target.value)}
            className={input}
          />
        </div>
      </div>

      <div>
        <label className={label} htmlFor="pattern">
          Pattern
        </label>
        <select
          id="pattern"
          value={values.pattern}
          onChange={(e) => onChange('pattern', e.target.value)}
          className={`${input} capitalize`}
        >
          {PATTERNS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <div>
        <p className={label}>Style tags</p>
        <div className="mt-2">
          <StyleTagChips
            selected={values.styleTags}
            onChange={(tags) => onChange('styleTags', tags)}
          />
        </div>
      </div>
    </fieldset>
  )
}
