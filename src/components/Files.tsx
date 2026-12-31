import { useEffect, useState } from 'react'
import { Check, Copy, Download } from 'lucide-react'
import { strToU8, zipSync } from 'fflate'
import type { Page } from '../course/pages.ts'

export function CopyButton({ text, label = 'Copy code', disabled }: { text: string; label?: string; disabled?: boolean }) {
  const [feedback, setFeedback] = useState<{ message: string } | null>(null)
  const status = feedback?.message ?? ''
  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedback(null), 1800)
    return () => window.clearTimeout(timer)
  }, [feedback])
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setFeedback({ message: 'Copied' })
    } catch {
      setFeedback({ message: 'Clipboard blocked' })
    }
  }
  return <button className={`icon-button tip${status ? ' feedback' : ''}`} aria-label={label}
    data-tip={disabled ? 'Fix the input first' : status || label} onClick={copy} disabled={disabled}>
    {status === 'Copied' ? <Check size={17} /> : <Copy size={17} />}
    <span className="sr-only" aria-live="polite">{status}</span>
  </button>
}

export function DownloadButton({ page, files, prominent, disabled }: {
  page: Page; files: Record<string, string>; prominent: boolean; disabled?: boolean
}) {
  const label = page.bundle ? 'Download package' : 'Download source'
  function download() {
    let file: Blob
    if (page.bundle) {
      const bytes = zipSync(Object.fromEntries(Object.entries(files).map(([file, content]) => [file, strToU8(content)])))
      file = new Blob([new Uint8Array(bytes)], { type: 'application/zip' })
    } else {
      file = new Blob([files[page.filename]], { type: 'text/plain;charset=utf-8' })
    }
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = page.bundle ? `${page.id}.zip` : page.filename
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 10000)
  }
  return <button className={prominent ? 'button run' : 'icon-button tip'} aria-label={label}
    data-tip={disabled ? 'Fix the input first' : label} onClick={download} disabled={disabled}>
    <Download size={17} />
    {prominent && <span>Download</span>}
  </button>
}
