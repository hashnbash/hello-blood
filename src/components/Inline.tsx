import { literalLocation } from '../course/model.ts'
import type { Page } from '../course/pages.ts'
import { selectLocation } from './SourceEditor.tsx'

export interface Location {
  line: number
  column: number
  length: number
}

interface Links {
  page: Page
  source: string
  file: string
  files: Record<string, string>
  sourceMode: boolean
  live: boolean
  openFile: (name: string) => void
  emphasize: (location: Location | null) => void
}

function term(text: string, links: Links, key: number) {
  const { page, source, openFile, emphasize, file, files, sourceMode } = links
  if (page.bundle && Object.hasOwn(page.bundle, text)) {
    return <button key={key} className="inline-code" title={`Open ${text}`} onClick={() => {
      openFile(text)
      document.querySelector('.playground')?.scrollIntoView({ block: 'nearest' })
    }}><code>{text}</code></button>
  }
  if (links.live && page.id === 'cli' && (text === 'west' || text === 'REPORT_REGION')) {
    const name = text === 'west' ? 'argument' : 'REPORT_REGION'
    return <button key={key} className="inline-code" title={`Edit ${name}`} onClick={() => {
      const input = document.querySelector<HTMLInputElement>(`[data-field="${name}"]`)
      input?.focus()
      input?.select()
    }}><code>{text}</code></button>
  }
  const field = links.live ? page.fields.find(f => f.name === text || f.initial === text) : undefined
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = new RegExp(`${/^\w/.test(text) ? '\\b' : ''}${escaped}${/\w$/.test(text) ? '\\b' : ''}`)
  // Look in the open file first, then in the other files of the same package.
  const destination = page.bundle && !match.test(source)
    ? Object.keys(files).find(name => match.test(files[name])) : file
  if (!destination) return <code key={key}>{text}</code>
  const current = destination === file
  const lines = (current ? source : files[destination]).split('\n')
  const literal = field && sourceMode ? literalLocation(lines, field.name) : undefined
  const guided = sourceMode ? undefined : field
  const line = literal?.line ?? guided?.line ?? lines.findIndex(row => match.test(row))
  if (line < 0) return <code key={key}>{text}</code>
  const location = literal ?? { line, column: guided?.column ?? lines[line].search(match), length: text.length }
  function reveal() {
    if (sourceMode && destination !== 'package.blood') return selectLocation(location)
    const control = field && document.querySelector<HTMLElement>(`[data-field="${field.name}"]`)
    const target = control || document.querySelector<HTMLElement>(`[data-line="${line}"]`)
    if (!target) return
    const block = matchMedia('(max-width: 820px)').matches ? 'center' : 'nearest'
    target.scrollIntoView({ block, inline: 'nearest' })
    target.focus({ preventScroll: true })
    if (!control) emphasize(location)
  }
  const preview = () => { if (current) emphasize(location) }
  const title = field && (guided || literal) ? `Edit ${field.name}` : `Show line ${line + 1}${current ? '' : ` in ${destination}`}`
  return <button key={key} className="inline-code" title={title}
    onMouseEnter={preview} onMouseLeave={() => emphasize(null)}
    onFocus={preview} onBlur={() => emphasize(null)} onClick={() => {
      if (current) return reveal()
      openFile(destination)
      requestAnimationFrame(reveal)
    }}>
    <code>{text}</code>
  </button>
}

export function Inline({ text, links }: { text: string; links?: Links }) {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, i) => {
    if (part.startsWith('`')) {
      const value = part.slice(1, -1)
      return links ? term(value, links, i) : <code key={i}>{value}</code>
    }
    if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>
    return part
  })
}
