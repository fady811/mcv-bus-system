/** DateRangePicker — shared, synced to URL params (from, to) via useDateRange. */
import { Input } from '@/components/ui/input'

interface DateRangePickerProps {
  from?: string
  to?: string
  onChange: (next: { from?: string; to?: string }) => void
}

export function DateRangePicker({ from, to, onChange }: DateRangePickerProps) {
  return (
    <div className="flex items-center gap-2">
      <Input
        type="date"
        value={from ?? ''}
        onChange={(e) => onChange({ from: e.target.value })}
        className="h-9 w-auto"
        aria-label="From date"
      />
      <span className="text-xs text-muted-foreground">to</span>
      <Input
        type="date"
        value={to ?? ''}
        onChange={(e) => onChange({ to: e.target.value })}
        className="h-9 w-auto"
        aria-label="To date"
      />
      {(from || to) && (
        <button
          type="button"
          onClick={() => onChange({ from: '', to: '' })}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          Clear
        </button>
      )}
    </div>
  )
}
