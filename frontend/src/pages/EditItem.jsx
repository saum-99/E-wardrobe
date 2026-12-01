import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { fetchItem, imageUrl, updateItem } from '../api'
import { PHOTO_ACCEPT, checkPhoto } from '../constants'
import ErrorMessage from '../components/ErrorMessage'
import ItemFields from '../components/ItemFields'
import PageHeader from '../components/PageHeader'
import { btnPrimary, btnText, fileInput, hint, label, pageNarrow, previewImg } from '../ui'

/** Edit an existing wardrobe item (fields + optional new photo) */
export default function EditItem() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState('')
  const [existingImage, setExistingImage] = useState('')
  const [category, setCategory] = useState('top')
  const [subcategory, setSubcategory] = useState('')
  const [primaryColor, setPrimaryColor] = useState('')
  const [secondaryColor, setSecondaryColor] = useState('')
  const [pattern, setPattern] = useState('solid')
  const [styleTags, setStyleTags] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('') // save failed
  const [loadError, setLoadError] = useState('') // item couldn't be loaded
  const [photoError, setPhotoError] = useState('') // unsupported photo
  const [reloadKey, setReloadKey] = useState(0) // bump to retry loading
  const [inputKey, setInputKey] = useState(0) // bump to clear the file input

  // Load item into the form
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    fetchItem(id)
      .then((item) => {
        if (cancelled) return
        setCategory(item.category || 'top')
        setSubcategory(item.subcategory || '')
        setPrimaryColor(item.primary_color || '')
        setSecondaryColor(item.secondary_color || '')
        setPattern(item.pattern || 'solid')
        setStyleTags(
          (item.style_tags || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        )
        setExistingImage(item.image_path || '')
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id, reloadKey])

  // Preview newly chosen photo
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
    setPhotoError(problem)
    if (problem) {
      e.target.value = '' // clear the rejected file; keep the current photo
      setPhoto(null)
      return
    }
    setPhoto(file)
  }

  async function onSubmit(e) {
    e.preventDefault()
    if (saving) return // already submitting
    const form = new FormData()
    form.append('category', category)
    form.append('subcategory', subcategory)
    form.append('primary_color', primaryColor)
    form.append('secondary_color', secondaryColor)
    form.append('pattern', pattern)
    form.append('style_tags', styleTags.join(','))
    if (photo) form.append('photo', photo)

    setSaving(true)
    setError('')
    try {
      await updateItem(id, form)
      navigate('/')
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  const setters = {
    category: setCategory,
    subcategory: setSubcategory,
    primaryColor: setPrimaryColor,
    secondaryColor: setSecondaryColor,
    pattern: setPattern,
    styleTags: setStyleTags,
  }

  // Drop the newly chosen photo; the item keeps its existing one
  function keepCurrentPhoto() {
    setPhoto(null)
    setPhotoError('')
    setInputKey((k) => k + 1) // clears the file input
  }

  const displayImage = preview || (existingImage ? imageUrl(existingImage) : '')

  if (loading) {
    return (
      <main className={pageNarrow}>
        <p className="text-sm text-stone">Loading…</p>
      </main>
    )
  }

  // Never show the form with blank defaults: saving it would overwrite the item
  if (loadError) {
    return (
      <main className={pageNarrow}>
        <PageHeader title="Edit item" />
        <ErrorMessage message={loadError} onRetry={() => setReloadKey((k) => k + 1)} />
        <Link to="/" className={`mt-4 ${btnText} -ml-2 text-olive`}>
          ← Back to wardrobe
        </Link>
      </main>
    )
  }

  return (
    <main className={pageNarrow}>
      <PageHeader
        title="Edit item"
        description="Update details or replace the photo."
        action={
          <Link to="/" className={`${btnText} text-stone hover:text-ink`}>
            Cancel
          </Link>
        }
      />

      <form onSubmit={onSubmit} className="space-y-5">
        <div>
          <label className={label}>Photo</label>
          <p className={`mt-0.5 ${hint}`}>
            Optional. Your current photo is kept unless you choose a new one.
          </p>
          <input
            key={inputKey}
            type="file"
            accept={PHOTO_ACCEPT}
            onChange={onPhotoChange}
            disabled={saving}
            className={fileInput}
          />
          <p className={`mt-1 ${hint}`}>JPG, PNG or WebP, up to 10 MB.</p>
          <ErrorMessage message={photoError} className="mt-2" />
          {displayImage && <img src={displayImage} alt="Preview" className={previewImg} />}
          {photo && (
            <button
              type="button"
              onClick={keepCurrentPhoto}
              disabled={saving}
              className={`mt-2 ${btnText} -ml-2 text-olive`}
            >
              Keep current photo instead
            </button>
          )}
        </div>

        <ItemFields
          values={{ category, subcategory, primaryColor, secondaryColor, pattern, styleTags }}
          onChange={(name, value) => setters[name](value)}
          disabled={saving}
        />

        {/* Save failed: press Save again to retry */}
        <ErrorMessage message={error} />

        <button
          type="submit"
          disabled={saving}
          className={`w-full ${btnPrimary}`}
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </main>
  )
}
