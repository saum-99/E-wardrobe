import { useState } from 'react'
import { Link } from 'react-router-dom'
import { generateOutfits, saveOutfit } from '../api'
import { STYLE_TAGS } from '../constants'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import OutfitCard from '../components/OutfitCard'
import PageHeader from '../components/PageHeader'
import { btnPrimary, btnSecondary, chip, hint, outfitGrid, page } from '../ui'

/** Pick an occasion, generate outfits, show them as photo cards */
export default function Outfits() {
  const [occasion, setOccasion] = useState('casual')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  // Per-card save status, keyed by card index: { status: 'saving'|'saved', error }
  const [saveState, setSaveState] = useState({})

  async function onSave(index, outfit) {
    const current = saveState[index]?.status
    if (current === 'saving' || current === 'saved') return // no double save
    setSaveState((s) => ({ ...s, [index]: { status: 'saving' } }))
    try {
      await saveOutfit({
        occasion: result.occasion,
        item_ids: outfit.items.map((item) => item.id),
        rationale: outfit.rationale,
      })
      setSaveState((s) => ({ ...s, [index]: { status: 'saved' } }))
    } catch (err) {
      // Button becomes clickable again, so it doubles as Try again
      setSaveState((s) => ({ ...s, [index]: { error: err.message } }))
    }
  }

  async function onGenerate() {
    if (loading) return // one request at a time
    setLoading(true)
    setError('')
    setSaveState({})
    try {
      const data = await generateOutfits(occasion)
      // Remember which occasion these outfits are for (the chip may change later)
      setResult({ ...data, occasion })
    } catch (err) {
      setResult(null)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className={page}>
      <PageHeader
        title="Outfits"
        description="Choose an occasion and get outfit ideas from your wardrobe."
      />

      {/* Single-select occasion chips */}
      <div className="flex flex-wrap gap-2">
        {STYLE_TAGS.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => setOccasion(tag)}
            disabled={loading}
            className={chip(occasion === tag)}
          >
            {tag}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={onGenerate}
        disabled={loading}
        className={`mt-4 w-full sm:w-auto ${btnPrimary}`}
      >
        {loading ? 'Generating…' : 'Generate outfits'}
      </button>

      <ErrorMessage message={error} onRetry={onGenerate} retrying={loading} className="mt-4" />
      {loading && (
        <p className="mt-4 text-sm text-stone">
          Putting outfits together. This can take up to a minute…
        </p>
      )}

      {/* Empty states: before the first try, missing categories, or nothing found */}
      {!result && !loading && !error && (
        <EmptyState title="No outfits yet" className="mt-6">
          Pick an occasion and press Generate outfits to get ideas from your wardrobe.
        </EmptyState>
      )}
      {result?.message && (
        <EmptyState
          title="Not enough items yet"
          className="mt-6"
          action={
            <Link to="/add" className={btnPrimary}>
              Add an item
            </Link>
          }
        >
          {result.message}
        </EmptyState>
      )}
      {result && !result.message && result.outfits.length === 0 && (
        <EmptyState title="No outfits for this occasion yet" className="mt-6">
          Try another occasion, or add more items tagged for it.
        </EmptyState>
      )}

      {result?.ai_failed && (
        <p className={`mt-4 ${hint}`}>
          The AI stylist was unavailable, so these are simple suggestions.
        </p>
      )}

      <div className={`mt-6 ${outfitGrid}`}>
        {result?.outfits.map((outfit, i) => {
          const state = saveState[i] || {}
          return (
            <OutfitCard key={i} items={outfit.items} rationale={outfit.rationale}>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSave(i, outfit)}
                  disabled={state.status === 'saving' || state.status === 'saved'}
                  className={btnSecondary}
                >
                  {state.status === 'saving'
                    ? 'Saving…'
                    : state.status === 'saved'
                      ? 'Saved ✓'
                      : 'Save'}
                </button>
                {state.error && (
                  <span className="text-xs text-red-700">{state.error}</span>
                )}
              </div>
            </OutfitCard>
          )
        })}
      </div>
    </main>
  )
}
