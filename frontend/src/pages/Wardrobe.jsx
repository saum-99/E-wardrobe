import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { deleteItem, fetchItems } from '../api'
import { STYLE_TAGS } from '../constants'
import CategoryFilter from '../components/CategoryFilter'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import ItemCard from '../components/ItemCard'
import PageHeader from '../components/PageHeader'
import { btnPrimary, btnSecondary, btnText, itemGrid, page, select } from '../ui'

/** "casual,office" -> ["casual", "office"] */
function tagsOf(item) {
  return (item.style_tags || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
}

/** Browse wardrobe items with category, color and occasion filters */
export default function Wardrobe() {
  const [category, setCategory] = useState('')
  const [color, setColor] = useState('') // a color family, e.g. "blue"
  const [occasion, setOccasion] = useState('')
  const [items, setItems] = useState([]) // the whole wardrobe; filtered below
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('') // loading the list failed
  const [deleteError, setDeleteError] = useState('')
  const [deletingId, setDeletingId] = useState(null)
  const [reloadKey, setReloadKey] = useState(0) // bump to retry loading

  // Load everything once (or when Try again is clicked); filters run in the browser
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    fetchItems()
      .then((data) => {
        if (!cancelled) setItems(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  async function handleDelete(id) {
    if (deletingId !== null) return // one delete at a time
    const item = items.find((i) => i.id === id)
    const name = item?.subcategory || item?.category || 'item'
    if (!window.confirm(`Delete this ${name}? This can't be undone.`)) return
    setDeletingId(id)
    setDeleteError('')
    try {
      await deleteItem(id)
      setItems((prev) => prev.filter((i) => i.id !== id))
    } catch (err) {
      setDeleteError(err.message) // item stays; click Delete again to retry
    } finally {
      setDeletingId(null)
    }
  }

  function clearFilters() {
    setCategory('')
    setColor('')
    setOccasion('')
  }

  // Color options: only the color families present in the wardrobe
  const colorOptions = [...new Set(items.flatMap((i) => i.color_families || []))].sort()

  const visible = items.filter(
    (i) =>
      (!category || i.category === category) &&
      (!color || (i.color_families || []).includes(color)) &&
      (!occasion || tagsOf(i).includes(occasion)),
  )
  const filtered = Boolean(category || color || occasion)

  return (
    <main className={page}>
      <PageHeader
        title="Wardrobe"
        description="Browse and filter your clothing pieces."
        action={
          <Link to="/add" className={btnPrimary}>
            Add item
          </Link>
        }
      />

      <CategoryFilter value={category} onChange={setCategory} />

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <select
          aria-label="Filter by color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className={`min-w-0 flex-1 sm:flex-none ${select}`}
        >
          <option value="">All colors</option>
          {colorOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by occasion"
          value={occasion}
          onChange={(e) => setOccasion(e.target.value)}
          className={`min-w-0 flex-1 sm:flex-none ${select}`}
        >
          <option value="">All occasions</option>
          {STYLE_TAGS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        {!loading && !error && (
          <span className="text-sm text-stone">
            {filtered
              ? `Showing ${visible.length} of ${items.length} items`
              : `${items.length} ${items.length === 1 ? 'item' : 'items'}`}
          </span>
        )}
        {filtered && (
          <button type="button" onClick={clearFilters} className={`${btnText} text-olive`}>
            Clear filters
          </button>
        )}
      </div>

      <ErrorMessage
        message={error}
        onRetry={() => setReloadKey((k) => k + 1)}
        retrying={loading}
        className="mt-4"
      />
      <ErrorMessage message={deleteError} className="mt-4" />
      {loading && <p className="mt-8 text-sm text-stone">Loading…</p>}

      {!loading && !error && items.length === 0 && (
        <EmptyState
          title="No items yet"
          className="mt-6"
          action={
            <Link to="/add" className={btnPrimary}>
              Add your first piece
            </Link>
          }
        >
          Add photos of your clothes to start building outfits.
        </EmptyState>
      )}

      {!loading && !error && items.length > 0 && visible.length === 0 && (
        <EmptyState
          title="No items match these filters"
          className="mt-6"
          action={
            <button type="button" onClick={clearFilters} className={btnSecondary}>
              Clear filters
            </button>
          }
        />
      )}

      <div className={`mt-6 ${itemGrid}`}>
        {visible.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            onDelete={handleDelete}
            deleting={deletingId === item.id}
          />
        ))}
      </div>
    </main>
  )
}
