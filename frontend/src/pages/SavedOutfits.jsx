import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { deleteSavedOutfit, fetchSavedOutfits } from '../api'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import OutfitCard from '../components/OutfitCard'
import PageHeader from '../components/PageHeader'
import { btnPrimary, btnText, outfitGrid, page } from '../ui'

/** Outfits the user saved from the Outfits page */
export default function SavedOutfits() {
  const [outfits, setOutfits] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('') // loading failed
  const [deleteError, setDeleteError] = useState('')
  const [deletingId, setDeletingId] = useState(null)
  const [reloadKey, setReloadKey] = useState(0) // bump to retry loading

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    fetchSavedOutfits()
      .then((data) => {
        if (!cancelled) setOutfits(data)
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
    if (!window.confirm('Delete this saved outfit? Your items stay in your wardrobe.')) return
    setDeletingId(id)
    setDeleteError('')
    try {
      await deleteSavedOutfit(id)
      setOutfits((prev) => prev.filter((o) => o.id !== id))
    } catch (err) {
      setDeleteError(err.message)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <main className={page}>
      <PageHeader title="Saved outfits" description="Outfits you kept from the Outfits page." />

      <ErrorMessage
        message={error}
        onRetry={() => setReloadKey((k) => k + 1)}
        retrying={loading}
      />
      <ErrorMessage message={deleteError} className="mt-4" />
      {loading && <p className="text-sm text-stone">Loading…</p>}

      {!loading && !error && outfits.length === 0 && (
        <EmptyState
          title="No saved outfits yet"
          action={
            <Link to="/outfits" className={btnPrimary}>
              Generate outfits
            </Link>
          }
        >
          Generate some outfits and press Save on the ones you like.
        </EmptyState>
      )}

      <div className={outfitGrid}>
        {outfits.map((outfit) => (
          <OutfitCard key={outfit.id} items={outfit.items} rationale={outfit.rationale}>
            {/* An item was deleted from the wardrobe: show what's left */}
            {outfit.incomplete && (
              <p className="mt-3 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900 ring-1 ring-amber-200">
                {outfit.items.length === 0
                  ? 'Incomplete: all items in this outfit were removed from your wardrobe.'
                  : `Incomplete: ${outfit.missing_count} ${
                      outfit.missing_count === 1 ? 'item was' : 'items were'
                    } removed from your wardrobe.`}
              </p>
            )}
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-ink/5 pt-1">
              <span className="min-w-0 truncate text-xs capitalize text-stone">
                {outfit.occasion}
                {outfit.created_at &&
                  ` · saved ${new Date(outfit.created_at).toLocaleDateString()}`}
              </span>
              <button
                type="button"
                onClick={() => handleDelete(outfit.id)}
                disabled={deletingId === outfit.id}
                className={`${btnText} -mr-2 shrink-0 text-stone hover:text-red-700`}
              >
                {deletingId === outfit.id ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </OutfitCard>
        ))}
      </div>
    </main>
  )
}
