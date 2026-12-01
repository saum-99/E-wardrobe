import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { buyCheck, imageUrl } from '../api'
import { PHOTO_ACCEPT, checkPhoto } from '../constants'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import OutfitCard from '../components/OutfitCard'
import PageHeader from '../components/PageHeader'
import {
  btnPrimary,
  btnSecondary,
  caption,
  fileInput,
  hint,
  outfitGrid,
  page,
  previewImg,
  sectionTitle,
  smallGrid,
  thumb,
  thumbImg,
} from '../ui'

/** Small photo tile used for matched and similar items */
function ItemTile({ item, text }) {
  return (
    <div className="min-w-0">
      <div className={thumb}>
        <img
          src={imageUrl(item.image_path)}
          alt={item.subcategory || item.category}
          className={thumbImg}
        />
      </div>
      <p className={caption}>{text}</p>
    </div>
  )
}

/** Upload a photo of something you might buy and see how it fits your wardrobe */
export default function BuyCheck() {
  const navigate = useNavigate()
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [inputKey, setInputKey] = useState(0) // changing it clears the file input

  // Local preview; also used for the candidate in example outfits
  useEffect(() => {
    if (!photo) {
      setPreview('')
      return
    }
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  function onPhotoChange(e) {
    const file = e.target.files?.[0] || null
    const problem = checkPhoto(file)
    setResult(null)
    setError(problem)
    if (problem) {
      e.target.value = '' // clear the rejected file
      setPhoto(null)
      return
    }
    setPhoto(file)
  }

  async function onCheck() {
    if (loading || !photo) return // one request at a time
    setLoading(true)
    setError('')
    setResult(null)
    try {
      setResult(await buyCheck(photo))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function onReset() {
    setPhoto(null)
    setResult(null)
    setError('')
    setInputKey((k) => k + 1)
  }

  // The photo stays in the browser; it is saved only when the Add form is submitted
  function onAdd() {
    navigate('/add', { state: { prefill: { photo, attrs: result.candidate } } })
  }

  const hasMatches = result && result.matched_count > 0

  return (
    <main className={page}>
      <PageHeader
        title="Should I buy this?"
        description="Upload a photo of something you are thinking of buying. Nothing is saved."
      />

      <div className="max-w-xl">
        <input
          key={inputKey}
          type="file"
          accept={PHOTO_ACCEPT}
          onChange={onPhotoChange}
          disabled={loading}
          className={fileInput}
        />
        <p className={`mt-1 ${hint}`}>JPG, PNG or WebP, up to 10 MB.</p>
        {preview && <img src={preview} alt="Preview" className={previewImg} />}
        {photo && !result && !error && (
          <button
            type="button"
            onClick={onCheck}
            disabled={loading}
            className={`mt-4 w-full sm:w-auto ${btnPrimary}`}
          >
            {loading ? 'Checking…' : 'Check this item'}
          </button>
        )}
        {loading && (
          <p className="mt-2 text-sm text-stone">
            Looking at your wardrobe. This can take a little while…
          </p>
        )}
        {/* Retry only makes sense when a valid photo is selected */}
        <ErrorMessage
          message={error}
          onRetry={photo ? onCheck : undefined}
          retrying={loading}
          className="mt-3"
        />
      </div>

      {/* Before anything is uploaded */}
      {!photo && !result && !error && (
        <EmptyState title="Thinking of buying something?" className="mt-6">
          Take or choose a photo of the item. You’ll see how many outfits it
          makes with what you own, and whether you already have something like it.
        </EmptyState>
      )}

      {result && (
        <section className="mt-8">
          {result.message ? (
            <EmptyState title="Nothing to compare yet">{result.message}</EmptyState>
          ) : hasMatches ? (
            <p className="font-display text-lg font-semibold text-ink sm:text-xl">
              Works with {result.matched_count}{' '}
              {result.matched_count === 1 ? 'item' : 'items'} you own and creates{' '}
              {result.outfit_count} {result.outfit_count === 1 ? 'outfit' : 'outfits'}
            </p>
          ) : (
            <EmptyState title="No good matches">
              None of your current items pair well with this one, so it would not
              add any outfits.
            </EmptyState>
          )}

          {result.ai_failed && (
            <p className={`mt-2 ${hint}`}>
              The AI stylist was unavailable, so this shows every item that
              could be worn with it, not only the best matches.
            </p>
          )}

          {hasMatches && (
            <>
              <h2 className={`mt-8 ${sectionTitle}`}>Items it works with</h2>
              <div className={`mt-3 ${smallGrid}`}>
                {result.matched_items.map((item) => (
                  <ItemTile key={item.id} item={item} text={item.subcategory || item.category} />
                ))}
              </div>

              <h2 className={`mt-8 ${sectionTitle}`}>Example outfits</h2>
              <div className={`mt-3 ${outfitGrid}`}>
                {result.example_outfits.map((outfit, i) => (
                  <OutfitCard
                    key={i}
                    // The new item has no stored photo: show the local preview
                    items={outfit.items.map((item) =>
                      item.id === 'candidate' ? { ...item, previewUrl: preview, label: 'New' } : item,
                    )}
                  />
                ))}
              </div>
            </>
          )}

          {result.similar_items.length > 0 && (
            <>
              <h2 className={`mt-8 ${sectionTitle}`}>You already own something similar</h2>
              <div className={`mt-3 ${smallGrid}`}>
                {result.similar_items.map((item) => (
                  <ItemTile
                    key={item.id}
                    item={item}
                    text={[item.primary_color, item.subcategory || item.category]
                      .filter(Boolean)
                      .join(' ')}
                  />
                ))}
              </div>
            </>
          )}

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={onAdd} disabled={loading} className={btnPrimary}>
              Add to wardrobe
            </button>
            <button
              type="button"
              onClick={onReset}
              disabled={loading}
              className={btnSecondary}
            >
              Not buying
            </button>
          </div>
        </section>
      )}
    </main>
  )
}
