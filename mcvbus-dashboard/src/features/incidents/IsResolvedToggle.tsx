/** IsResolvedToggle — "Open only" (default) / "Show all". */
interface IsResolvedToggleProps {
  openOnly: boolean
  onChange: (openOnly: boolean) => void
}

export function IsResolvedToggle({ openOnly, onChange }: IsResolvedToggleProps) {
  return (
    <div className="flex rounded-full border border-input p-0.5 text-xs font-medium">
      <button
        type="button"
        onClick={() => onChange(true)}
        className={
          openOnly
            ? 'rounded-full bg-primary px-3 py-1 text-primary-foreground'
            : 'px-3 py-1 text-muted-foreground hover:text-foreground'
        }
      >
        Open only
      </button>
      <button
        type="button"
        onClick={() => onChange(false)}
        className={
          !openOnly
            ? 'rounded-full bg-primary px-3 py-1 text-primary-foreground'
            : 'px-3 py-1 text-muted-foreground hover:text-foreground'
        }
      >
        Show all
      </button>
    </div>
  )
}
