// Shared Tailwind class strings so every page looks and spaces the same.
// Tap targets are at least ~40px tall; inputs use 16px text on phones
// (smaller text makes iPhones zoom in when the field is tapped).

// Page wrappers
export const page = 'mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8'
export const pageNarrow = 'mx-auto max-w-xl px-4 py-6 sm:px-6 sm:py-8'

// Text
export const pageTitle = 'font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl'
export const subtitle = 'mt-1 text-sm text-stone'
export const sectionTitle = 'font-display text-lg font-semibold text-ink'
export const hint = 'text-xs text-stone'

// Buttons
const btnBase =
  'inline-flex min-h-[44px] items-center justify-center rounded-md px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60'
export const btnPrimary = `${btnBase} bg-olive text-linen hover:bg-ink`
export const btnSecondary = `${btnBase} bg-white/70 text-ink ring-1 ring-ink/15 hover:bg-white`
// Small text-style action (Edit, Delete) that is still easy to tap
export const btnText =
  'inline-flex min-h-[36px] items-center rounded px-2 text-sm underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-60'

/** Toggle chip (categories, occasions, style tags) */
export function chip(active) {
  return `min-h-[40px] rounded-md px-3 py-2 text-sm capitalize transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
    active
      ? 'bg-olive text-linen'
      : 'bg-white/70 text-stone ring-1 ring-ink/10 hover:bg-white hover:text-ink'
  }`
}

// Cards and photos
export const card = 'rounded-lg bg-white/70 shadow-sm ring-1 ring-ink/5'
export const thumb = 'aspect-[3/4] overflow-hidden rounded bg-mist'
export const thumbImg = 'h-full w-full object-cover'
export const caption = 'mt-1 truncate text-xs capitalize text-stone'

// Grids: 2 columns on phones
export const itemGrid = 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4'
export const smallGrid = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5'
export const outfitGrid = 'grid gap-4 sm:grid-cols-2 sm:gap-5'

// Form controls
export const label = 'block text-sm font-semibold text-ink'
export const input =
  'mt-1 min-h-[44px] w-full rounded-md border border-ink/15 bg-white/80 px-3 py-2 text-base outline-none focus:border-olive sm:text-sm'
export const select =
  'min-h-[44px] rounded-md border border-ink/15 bg-white/80 px-3 py-2 text-base capitalize text-ink outline-none focus:border-olive sm:text-sm'
export const fileInput =
  'mt-1 block w-full min-w-0 text-sm text-stone file:mr-3 file:min-h-[40px] file:rounded-md file:border-0 file:bg-olive file:px-3 file:py-2 file:text-sm file:font-semibold file:text-linen'
export const previewImg = 'mt-3 max-h-64 w-full rounded-lg object-cover ring-1 ring-ink/10'
