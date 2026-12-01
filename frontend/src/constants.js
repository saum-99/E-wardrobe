// Shared option lists from PLAN.md

export const CATEGORIES = [
  'top',
  'bottom',
  'footwear',
  'outerwear',
  'dress',
  'accessory',
]

export const PATTERNS = [
  'solid',
  'striped',
  'checked',
  'printed',
  'floral',
  'other',
]

export const STYLE_TAGS = [
  'casual',
  'office',
  'party',
  'date',
  'travel',
  'formal',
]

// Empty in dev: Vite proxies /items and /uploads to the FastAPI backend
export const API_BASE = ''

// Photo uploads: same limits as the backend's read_photo()
export const MAX_PHOTO_MB = 10
export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp'
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** Return a friendly error for an unsupported photo, or '' if it's fine */
export function checkPhoto(file) {
  if (!file) return ''
  const name = (file.name || '').toLowerCase()
  const type = (file.type || '').toLowerCase()
  // iPhones sometimes report HEIC with an empty type, so check the name too
  if (/\.(heic|heif)$/.test(name) || type.includes('heic') || type.includes('heif')) {
    return "iPhone HEIC photos aren't supported. Export it as JPG, or set iPhone Camera › Formats › Most Compatible."
  }
  if (!PHOTO_TYPES.includes(type)) {
    return 'Only JPG, PNG or WebP photos are supported.'
  }
  if (file.size === 0) return 'The photo is empty.'
  if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
    return `This photo is larger than ${MAX_PHOTO_MB} MB. Please use a smaller image.`
  }
  return ''
}
