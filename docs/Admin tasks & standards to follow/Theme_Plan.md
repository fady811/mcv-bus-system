# Theme Plan — Dark & Light Mode for MCV Dashboard

## Current State

| Aspect | Status |
|---|---|
| Tailwind `darkMode` | `['class']` — toggle via `.dark` on `<html>` |
| CSS variables | `:root` (light) and `.dark` blocks already defined in `index.css` |
| `index.html` | Hard-coded `<html class="dark">` — no toggle mechanism |
| Components | 22 files use raw colour classes (`bg-white/5`, `text-white`, `border-white/10`, `hover:bg-white/5`) that only work in dark mode |
| Theme persistence | None — no localStorage, no system-preference detection |
| Toggle UI | None — no button or dropdown exists |

**Bottom line:** The CSS variable plumbing for both themes exists, but the dashboard is locked to dark mode because (a) `<html>` is hard-coded to `.dark`, (b) 44 occurrences of raw dark-only colour classes bypass the variable system, and (c) there is no toggle or persistence.

---

## Design Decisions

1. **Three modes:** Light, Dark, System (follow `prefers-color-scheme`). Default: System.
2. **Persistence:** `localStorage` key `mcvbus_theme` with values `light | dark | system`.
3. **No flash of wrong theme (FOWT):** An inline `<script>` in `index.html` reads storage and applies the class before the first paint — no React involvement.
4. **Toggle location:** TopBar, between the SignalR indicator and the notification bell — a simple icon button that cycles `system → light → dark → system`.
5. **State management:** Zustand slice in `ui.store.ts` (for reactive icon rendering), synced to `localStorage` + `<html>` class.

---

## Implementation Plan

### Step 1 — Theme infrastructure (`useTheme` hook + init script)

**Files:**

- **`src/hooks/useTheme.ts`** — New hook.
  ```ts
  type Theme = 'light' | 'dark' | 'system'
  
  const STORAGE_KEY = 'mcvbus_theme'
  
  function getSystemTheme(): 'light' | 'dark' {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  
  function applyTheme(theme: Theme) {
    const resolved = theme === 'system' ? getSystemTheme() : theme
    document.documentElement.classList.toggle('dark', resolved === 'dark')
  }
  ```
  - Reads/writes `localStorage`.
  - Calls `applyTheme()` on change.
  - Listens to `matchMedia` change event so "System" reacts to OS-level switches in real time.
  - Exposes `{ theme, setTheme, resolvedTheme }`.

- **`index.html`** — Replace `<html lang="en" class="dark">` with `<html lang="en">` and add an inline `<script>` that reads `mcvbus_theme` from storage and applies the correct class before first paint (prevents FOWT).
  ```html
  <script>
    (function(){
      var t = localStorage.getItem('mcvbus_theme') || 'system';
      var dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
      if (dark) document.documentElement.classList.add('dark');
    })();
  </script>
  ```

- **`src/store/ui.store.ts`** — Add `theme: Theme` and `setTheme(t: Theme)` fields. `setTheme` writes to localStorage, calls `applyTheme()`, and updates the store.

### Step 2 — Theme toggle button in TopBar

**File:** `src/components/layout/TopBar.tsx`

- Add a `ThemeToggle` button between the SignalR indicator and the notification bell.
- Three icons cycling on click: `Monitor` (system) → `Sun` (light) → `Moon` (dark) → `Monitor`.
- Tooltip shows the current mode name.
- Uses `useTheme()` hook from Step 1.

### Step 3 — Fix raw dark-only colour classes (22 files, 44 occurrences)

Every raw colour class that only looks correct in dark mode must be replaced with a semantic Tailwind class or a `dark:` variant pair. The table below lists every file and the fix pattern.

| File | Raw Classes | Replacement |
|---|---|---|
| `GlassCard.tsx` | `bg-white/5`, `border-white/10`, `hover:bg-white/8`, `hover:border-white/20` | `bg-card/50 border-border hover:bg-accent hover:border-border` |
| `SummaryGrid.tsx` | `bg-white/5`, `border-white/10`, `bg-white/10` (skeleton) | `bg-card/50 border-border`, skeleton → `bg-muted` |
| `RecentIncidentsPanel.tsx` | `bg-white/5`, `border-white/10`, `hover:bg-white/5`, `text-white/50`, `text-white/60` | `bg-card border-border hover:bg-accent text-muted-foreground` |
| `ActiveTripsMap.tsx` | `bg-black/20`, `bg-black/50`, `text-white/50`, `text-white/60`, `ring-white/10` | `bg-background/80 text-muted-foreground ring-border` |
| `Sidebar.tsx` | `hover:bg-white/5` | `hover:bg-accent` |
| `TopBar.tsx` | `hover:bg-white/5` (×2) | `hover:bg-accent` |
| `LoginForm.tsx` | `bg-white/5`, `border-white/10` | `bg-input border-input` |
| `StatusChip.tsx` | Raw `text-*` + `bg-*` with white alpha | Use semantic or `dark:` pairs |
| `LivePulseRing.tsx` | `border-white` alpha | `border-primary` or `dark:border-white` pair |
| `AuditLogFilterPanel.tsx` | `hover:bg-white/5` | `hover:bg-accent` |
| `DriverLookup.tsx` | `hover:bg-white/5`, `bg-white/5` | `hover:bg-accent bg-muted` |
| `RouteDetailDrawer.tsx` | `border-white/10` | `border-border` |
| `RouteFormModal.tsx` | `border-white/10` | `border-border` |
| `StopFormModal.tsx` | `bg-white/5`, `border-white/10` | `bg-muted border-border` |
| `BulkScheduleModal.tsx` | `border-white/10` | `border-border` |
| `RatingsPanel.tsx` | `bg-white/5`, `text-white` | `bg-muted text-foreground` |
| `TripMap.tsx` | `ring-white/40` (×2) | `ring-background/60` |
| `RoutesPage.tsx` | `border-white/10` | `border-border` |
| `alert-dialog.tsx` | `bg-black/80` | `bg-background/80` |
| `dialog.tsx` | `bg-black/80` | `bg-background/80` |
| `sheet.tsx` | `bg-black/80` | `bg-background/80` |

**Rule of thumb:**
- `bg-white/5` → `bg-card` or `bg-muted`
- `border-white/10` → `border-border`
- `hover:bg-white/5` → `hover:bg-accent`
- `text-white` → `text-foreground`
- `bg-black/N` (overlay) → `bg-background/N`
- Coloured status classes (green/amber/red text + bg) → keep as-is; they work in both themes

### Step 4 — Scrollbar & miscellaneous CSS

**File:** `src/index.css`

- Scrollbar thumb colours already use `bg-muted` / `bg-muted-foreground` — ✅ no changes needed.
- Verify the `body` background and text use variables — ✅ `bg-background text-foreground` already applied.

### Step 5 — Map tile style

**File:** Any component importing `MAP_STYLE`.

The MapLibre tile style is a single URL. For a true theme-aware map:
- Add a `VITE_MAP_STYLE_LIGHT` env var alongside `VITE_MAP_STYLE`.
- In `ActiveTripsMap.tsx` and `TripMap.tsx`, select the style based on `resolvedTheme`.
- If only one style URL is configured, use it for both (no-op graceful fallback).
- The fallback demo tiles (`demotiles.maplibre.org`) are neutral and work in either mode.

### Step 6 — Testing checklist

| Check | How |
|---|---|
| No FOWT on hard refresh in either mode | Open DevTools → disable cache → reload in light, dark, system |
| System mode reacts to OS toggle | macOS/Windows: change system appearance while dashboard is open |
| Preference survives reload | Set to light → F5 → confirm still light |
| All 11 pages render correctly in light | Visit every page, check for invisible text / missing borders |
| All 11 pages render correctly in dark | Same |
| Modals / drawers / dropdowns | Open each in both themes — overlays, borders, text all visible |
| Map tiles | Verify the map doesn't look broken in light mode |
| Login page | Glass card, inputs, error banners visible in both modes |
| Mobile sidebar overlay | `bg-black/60` backdrop visible in light mode |

---

## File Change Summary

| Action | Files |
|---|---|
| **New** | `src/hooks/useTheme.ts` |
| **Modified** | `index.html`, `src/store/ui.store.ts`, `src/components/layout/TopBar.tsx`, `src/index.css` (minor) |
| **Colour fixes** | 22 component files (see Step 3 table) |
| **Optional** | `.env` (`VITE_MAP_STYLE_LIGHT`), map components |

**Total:** ~24 files touched, 1 new file. No new dependencies.

---

## Commit Strategy

```
feat(dashboard): add dark/light/system theme toggle

- useTheme hook with localStorage persistence + OS media query listener
- Inline init script in index.html to prevent flash of wrong theme
- ThemeToggle button in TopBar (Sun/Moon/Monitor icons)
- Replace 44 raw dark-only colour classes across 22 files with semantic
  Tailwind classes that work in both light and dark modes
```
