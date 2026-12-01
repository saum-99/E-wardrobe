import { useEffect, useState } from 'react'
import { fetchHealth } from '../api'

const CHECK_EVERY_MS = 30000

/** Thin warning bar shown when the backend or the AI model (Ollama) is down */
export default function HealthBanner() {
  const [problem, setProblem] = useState('')

  useEffect(() => {
    let cancelled = false
    async function check() {
      try {
        const h = await fetchHealth()
        if (cancelled) return
        if (!h.database) {
          setProblem(h.message || "The database can't be opened.")
        } else if (!h.ai || !h.ai_model) {
          setProblem(
            `AI is unavailable: ${h.message} Photo tagging, outfits and the buy check won't work until it's back.`,
          )
        } else {
          setProblem('')
        }
      } catch (err) {
        if (!cancelled) setProblem(err.message)
      }
    }
    check()
    const timer = setInterval(check, CHECK_EVERY_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [])

  if (!problem) return null
  return (
    <div role="status" className="border-b border-amber-200 bg-amber-50">
      <p className="mx-auto max-w-6xl px-4 py-2 text-sm text-amber-900 sm:px-6">
        {problem}
      </p>
    </div>
  )
}
