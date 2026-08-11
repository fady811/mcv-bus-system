/**
 * SeverityFilter — pill buttons: All | Low | Medium | High | Critical.
 *
 * `GET /incidents` only accepts a single `severity` value, not a set — so
 * "Critical" filters to severity 4 specifically. Severity 5 (also labelled
 * "Critical" in StatusChip, just a darker shade) is still visible under
 * "All", just not independently filterable with a 5-pill UI over a
 * single-value query param.
 */
const SEVERITY_PILLS: Array<{ value: 1 | 2 | 3 | 4 | 5 | ''; label: string }> = [
  { value: '', label: 'All' },
  { value: 1, label: 'Low' },
  { value: 2, label: 'Medium' },
  { value: 3, label: 'High' },
  { value: 4, label: 'Critical' },
]

interface SeverityFilterProps {
  value: 1 | 2 | 3 | 4 | 5 | ''
  onChange: (value: 1 | 2 | 3 | 4 | 5 | '') => void
}

export function SeverityFilter({ value, onChange }: SeverityFilterProps) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {SEVERITY_PILLS.map((pill) => (
        <button
          key={pill.label}
          type="button"
          onClick={() => onChange(pill.value)}
          className={
            value === pill.value
              ? 'rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground'
              : 'rounded-full border border-input px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground'
          }
        >
          {pill.label}
        </button>
      ))}
    </div>
  )
}
