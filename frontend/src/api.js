import { API_BASE } from './constants'

const SERVER_DOWN = "Can't reach the server. Is the backend running?"

/** Build a path against API_BASE (empty string = same origin via Vite proxy) */
function apiPath(path) {
  return `${API_BASE}${path}`
}

/**
 * fetch() wrapper used by every API call.
 * Returns parsed JSON, or throws an Error with a readable message:
 * the server's {"detail": "..."} when there is one, otherwise `fallback`.
 */
async function request(path, options, fallback) {
  let res
  try {
    res = await fetch(apiPath(path), options)
  } catch {
    throw new Error(SERVER_DOWN) // network error: backend not running
  }
  let data = null
  try {
    data = await res.json()
  } catch {
    // Not JSON (e.g. the Vite proxy's error page when the backend is down)
  }
  if (!res.ok) {
    if (typeof data?.detail === 'string') throw new Error(data.detail)
    // No JSON body from a 5xx usually means the proxy couldn't reach the backend
    throw new Error(data === null && res.status >= 500 ? SERVER_DOWN : fallback)
  }
  return data
}

/** Full URL for a stored image_path like /uploads/foo.png */
export function imageUrl(imagePath) {
  if (!imagePath) return ''
  return apiPath(imagePath)
}

/** GET /items: the whole wardrobe (filtering happens in the page) */
export function fetchItems() {
  return request('/items', undefined, 'Could not load your wardrobe.')
}

/** GET /items/:id */
export function fetchItem(id) {
  return request(`/items/${id}`, undefined, 'Could not load this item.')
}

/** DELETE /items/:id */
export function deleteItem(id) {
  return request(`/items/${id}`, { method: 'DELETE' }, 'Could not delete this item.')
}

/** POST /items as multipart form (photo + fields) */
export function createItem(formData) {
  return request('/items', { method: 'POST', body: formData }, 'Could not save this item.')
}

/** POST /items/analyze: AI-suggested attributes for a photo (saves nothing) */
export function analyzeItem(photo) {
  const form = new FormData()
  form.append('photo', photo)
  return request('/items/analyze', { method: 'POST', body: form }, 'Could not analyze this photo.')
}

/** POST /buy-check: how a photographed item fits the wardrobe (saves nothing) */
export function buyCheck(photo) {
  const form = new FormData()
  form.append('photo', photo)
  return request('/buy-check', { method: 'POST', body: form }, 'Could not check this item.')
}

/** PUT /items/:id as multipart form (fields + optional photo) */
export function updateItem(id, formData) {
  return request(`/items/${id}`, { method: 'PUT', body: formData }, 'Could not save your changes.')
}

/** POST /outfits/generate: AI-ranked outfits for an occasion (saves nothing) */
export function generateOutfits(occasion) {
  return request(
    '/outfits/generate',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ occasion }),
    },
    'Could not generate outfits.',
  )
}

/** POST /outfits/saved: keep an outfit ({occasion, item_ids, rationale}) */
export function saveOutfit(outfit) {
  return request(
    '/outfits/saved',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(outfit),
    },
    'Could not save this outfit.',
  )
}

/** GET /outfits/saved: saved outfits, newest first */
export function fetchSavedOutfits() {
  return request('/outfits/saved', undefined, 'Could not load saved outfits.')
}

/** DELETE /outfits/saved/:id */
export function deleteSavedOutfit(id) {
  return request(`/outfits/saved/${id}`, { method: 'DELETE' }, 'Could not delete this outfit.')
}

/** GET /health: is the database / AI model reachable? */
export function fetchHealth() {
  return request('/health', undefined, 'Health check failed.')
}
