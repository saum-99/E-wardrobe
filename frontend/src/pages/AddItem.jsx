import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { analyzeItem, createItem } from '../api'
import { PHOTO_ACCEPT, checkPhoto } from '../constants'
import ErrorMessage from '../components/ErrorMessage'
import ItemFields from '../components/ItemFields'
import PageHeader from '../components/PageHeader'
import { btnPrimary, btnSecondary, fileInput, hint, label, pageNarrow, previewImg } from '../ui'

/** Upload a photo and save a new wardrobe item */
export default function AddItem() {
  const navigate = useNavigate()
  // Set when arriving from "Should I buy this?": photo + already-detected tags
  const prefill = useLocation().state?.prefill
  const [photo, setPhoto] = useState(prefill?.photo || null)
  const [preview, setPreview] = useState('')
  const [category, setCategory] = useState(prefill?.attrs.category || 'top')
  const [subcategory, setSubcategory] = useState(prefill?.attrs.subcategory || '')
  const [primaryColor, setPrimaryColor] = useState(prefill?.attrs.primary_color || '')
  const [secondaryColor, setSecondaryColor] = useState(prefill?.attrs.secondary_color || '')
  const [pattern, setPattern] = useState(prefill?.attrs.pattern || 'solid')
  const [styleTags, setStyleTags] = useState(prefill?.attrs.style_tags || [])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('') // save failed
  const [photoError, setPhotoError] = useState('') // unsupported photo
  const latestPhoto = useRef(prefill?.photo || null) // photo currently selected
  const [analyzing, setAnalyzing] = useState(false)
  const [aiNote, setAiNote] = useState('')

  // Revoke object URL when photo changes / unmounts
  useEffect(() => {
    if (!photo) {
      setPreview('')
      return
    }
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  // Ask the AI for suggestions and pre-fill the form (all fields stay editable)
  async function analyze(file) {
    setAnalyzing(true)
    setAiNote('')
    try {
      const r = await analyzeItem(file)
      // Ignore the result if the user picked another photo meanwhile
      if (latestPhoto.current !== file) return
      setCategory(r.category)
      setSubcategory(r.subcategory)
      setPrimaryColor(r.primary_color)
      setSecondaryColor(r.secondary_color)
      setPattern(r.pattern)
      setStyleTags(r.style_tags)
    } catch (err) {
      if (latestPhoto.current !== file) return
      setAiNote(
        `Couldn't auto-detect details: ${err.message} You can fill them in manually or try again.`,
      )
    } finally {
      if (latestPhoto.current === file) setAnalyzing(false)
    }
  }

  function onPhotoChange(e) {
    const file = e.target.files?.[0] || null
    const problem = checkPhoto(file)
    setPhotoError(problem)
    setError('')
    setAiNote('')
    setAnalyzing(false)
    if (problem) {
      e.target.value = '' // clear the rejected file from the input
      latestPhoto.current = null
      setPhoto(null)
      return
    }
    latestPhoto.current = file
    setPhoto(file)
    if (file) analyze(file)
  }

  async function onSubmit(e) {
    e.preventDefault()
    if (saving) return // already submitting
    if (!photo) {
      setError('Please choose a photo.')
      return
    }

    const form = new FormData()
    form.append('photo', photo)
    form.append('category', category)
    form.append('subcategory', subcategory)
    form.append('primary_color', primaryColor)
    form.append('secondary_color', secondaryColor)
    form.append('pattern', pattern)
    form.append('style_tags', styleTags.join(','))

    setSaving(true)
    setError('')
    try {
      await createItem(form)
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

  return (
    <main className={pageNarrow}>
      <PageHeader title="Add item" description="Upload a photo and fill in the details." />

      <form onSubmit={onSubmit} className="space-y-5">
        {/* Photo picker + live preview */}
        <div>
          <label className={label}>Photo</label>
          <input
            type="file"
            accept={PHOTO_ACCEPT}
            onChange={onPhotoChange}
            disabled={saving}
            className={fileInput}
          />
          <p className={`mt-1 ${hint}`}>JPG, PNG or WebP, up to 10 MB.</p>
          {preview && <img src={preview} alt="Preview" className={previewImg} />}
          {analyzing && <p className="mt-2 text-sm text-stone">Analyzing photo…</p>}
          {aiNote && (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <p className={hint}>{aiNote}</p>
              <button
                type="button"
                onClick={() => analyze(photo)}
                disabled={analyzing || saving}
                className={btnSecondary}
              >
                Try detection again
              </button>
            </div>
          )}
          <ErrorMessage message={photoError} className="mt-2" />
        </div>

        {/* Disable all fields while the AI is working */}
        <ItemFields
          values={{ category, subcategory, primaryColor, secondaryColor, pattern, styleTags }}
          onChange={(name, value) => setters[name](value)}
          disabled={analyzing}
        />

        {/* Save failed: fix or just press Save again to retry */}
        <ErrorMessage message={error} />

        <button
          type="submit"
          disabled={saving || analyzing}
          className={`w-full ${btnPrimary}`}
        >
          {saving ? 'Saving…' : 'Save item'}
        </button>
      </form>
    </main>
  )
}
