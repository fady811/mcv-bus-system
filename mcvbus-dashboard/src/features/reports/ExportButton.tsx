/**
 * ExportButton — fetches a report as CSV via Axios (so the auth header is
 * attached) and triggers a Blob download. Never a raw <a href> — that would
 * hit the endpoint with no Authorization header and just 401.
 */
import { useState } from 'react'
import { toast } from 'sonner'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { reportsApi } from '@/api/reports.api'

interface ExportButtonProps {
  endpoint: string
  params?: Record<string, string | number | undefined>
  filename: string
}

export function ExportButton({ endpoint, params, filename }: ExportButtonProps) {
  const [isExporting, setIsExporting] = useState(false)

  async function handleExport() {
    setIsExporting(true)
    try {
      const blob = await reportsApi.exportCsv(endpoint, params)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      toast.error('Failed to export CSV.')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={handleExport} disabled={isExporting}>
      <Download className="mr-1.5 h-3.5 w-3.5" />
      {isExporting ? 'Exporting…' : 'Export CSV'}
    </Button>
  )
}
