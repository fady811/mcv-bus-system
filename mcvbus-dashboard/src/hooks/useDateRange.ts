import { useSearchParams } from 'react-router-dom'

/** URL-synced date range (from, to) — shared by every Reports tab. */
export function useDateRange() {
  const [params, setParams] = useSearchParams()
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''

  function setRange(next: { from?: string; to?: string }) {
    setParams((prev) => {
      if (next.from !== undefined) {
        if (next.from) prev.set('from', next.from)
        else prev.delete('from')
      }
      if (next.to !== undefined) {
        if (next.to) prev.set('to', next.to)
        else prev.delete('to')
      }
      return prev
    })
  }

  return { from: from || undefined, to: to || undefined, setRange }
}
