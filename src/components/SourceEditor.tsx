import { memo, useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react'
import { highlight } from './Code.tsx'
import type { Location } from './Inline.tsx'
import './source-editor.css'

function renderSource(text: string, focus?: Location) {
  // Bound the number of token spans rebuilt when editing a very long line.
  if (text.length <= 2048) return highlight(text, focus)
  if (!focus) return text
  const { column, length } = focus
  const start = Math.max(0, column)
  const end = Math.max(start, column + length)
  return <>{text.slice(0, start)}<mark>{text.slice(start, end)}</mark>{text.slice(end)}</>
}

const SourceLine = memo(function SourceLine({ index, text, focus }: { index: number; text: string; focus?: Location }) {
  return <div className="source-editor-line">
    <span className="source-editor-number">{index + 1}</span>
    <span className="source-editor-row">
      <span className="source-editor-text" data-source-line={index}>{renderSource(text, focus)}</span>
    </span>
  </div>
})

function textBoundary(row: HTMLElement, offset: number): [Node, number] {
  const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const length = node.textContent?.length ?? 0
    if (offset <= length) return [node, offset]
    offset -= length
  }
  return [row, row.childNodes.length]
}

function sourceBounds(editor: Element, input: HTMLTextAreaElement, line: number, start: number, end: number, text: string) {
  const row = editor.querySelector<HTMLElement>(`[data-source-line="${line}"]`)
  const range = new Range()
  if (row) {
    range.setStart(...textBoundary(row, start))
    range.setEnd(...textBoundary(row, end))
    const origin = row.getBoundingClientRect()
    const grid = row.closest('.source-editor-lines')!.getBoundingClientRect()
    const bounds = range.getBoundingClientRect()
    return {
      top: (bounds.height ? bounds.top : origin.top) - grid.top,
      bottom: (bounds.height ? bounds.bottom : origin.bottom) - grid.top,
      left: bounds.height ? bounds.left - origin.left : 0,
      right: bounds.height ? bounds.right - origin.left : 0,
    }
  }

  // Large sources have no mirror and retain the unwrapped textarea.
  const measure = document.createElement('pre')
  measure.className = 'source-editor-measure'
  const content = document.createTextNode(text + ' ')
  measure.append(content)
  editor.append(measure)
  range.setStart(content, start)
  range.setEnd(content, end)
  const bounds = range.getBoundingClientRect()
  const origin = measure.getBoundingClientRect().left
  measure.remove()
  const style = getComputedStyle(input)
  const lineHeight = parseFloat(style.lineHeight)
  const top = parseFloat(style.paddingTop) + line * lineHeight
  return { top, bottom: top + lineHeight, left: bounds.left - origin, right: bounds.right - origin }
}

export function selectLocation({ line, column, length }: Location): void {
  const editor = document.querySelector('.source-editor:not([hidden])')
  const input = editor?.querySelector('textarea')
  if (!editor || !input || ![line, column, length].every(value => Number.isSafeInteger(value) && value >= 0)) return

  const text = input.value
  let start = 0
  for (let index = 0; index < line; index++) {
    const next = text.indexOf('\n', start)
    if (next < 0) return
    start = next + 1
  }
  const newline = text.indexOf('\n', start)
  const end = newline < 0 ? text.length : newline
  if (column > end - start) return
  const rangeEnd = Math.min(column + length, end - start)
  const { top, bottom, left, right } = sourceBounds(editor, input, line, column, rangeEnd, text.slice(start, end))

  input.focus({ preventScroll: true })
  input.setSelectionRange(start + column, start + rangeEnd)
  if (top < input.scrollTop || bottom > input.scrollTop + input.clientHeight) {
    input.scrollTop = bottom - top > input.clientHeight ? top : (top + bottom - input.clientHeight) / 2
  }
  if (getComputedStyle(input).whiteSpace === 'pre') {
    if (left < input.scrollLeft || right - left >= input.clientWidth) {
      input.scrollLeft = left - 8
    } else if (right > input.scrollLeft + input.clientWidth) {
      input.scrollLeft = right + 8 - input.clientWidth
    }
  }
  input.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function syncScroll(editor: HTMLDivElement | null, input: HTMLTextAreaElement) {
  editor?.style.setProperty('--source-scroll-x', `${-input.scrollLeft}px`)
  editor?.style.setProperty('--source-scroll-y', `${-input.scrollTop}px`)
}

export function SourceEditor({ source, change, location, hidden }: {
  source: string; change: (text: string) => void; location?: Location | null; hidden?: boolean
}) {
  const editor = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  // Firefox commits text before the final input event. A React render at
  // compositionend would put the previous controlled value back in the field.
  function endComposition() {
    editor.current?.removeAttribute('data-composing')
  }
  const lines = useMemo(() => {
    // This bounds preview work; the textarea still accepts the full paste.
    if (source.length > 16 * 1024) return null
    const rows = source.split(/\r\n?|\n/)
    return rows.length <= 2048 ? rows : null
  }, [source])
  const hasMirror = lines !== null
  const gutter = { '--source-number-digits': String(lines?.length ?? 1).length } as CSSProperties
  useLayoutEffect(() => {
    const root = editor.current
    const textarea = input.current
    if (hidden || !hasMirror || !root || !textarea) return
    const setWidth = (width: number) => root.style.setProperty('--source-text-width', `${width}px`)
    setWidth(textarea.clientWidth)
    syncScroll(root, textarea)
    const observer = new ResizeObserver(([entry]) => {
      // The content box excludes classic scrollbars; preserve its fractional width.
      const style = getComputedStyle(textarea)
      setWidth(entry.contentRect.width + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight))
    })
    observer.observe(textarea)
    return () => observer.disconnect()
  }, [hidden, hasMirror])

  return (
    <div ref={editor} hidden={hidden} inert={hidden} style={gutter} className={`editor source-editor${!lines ? ' source-editor-large' : ''}`}>
      {lines && <div className="source-editor-mirror" aria-hidden="true" inert>
        <div className="source-editor-lines">{lines.map((text, index) => (
          <SourceLine key={index} index={index} text={text} focus={location?.line === index ? location : undefined} />
        ))}</div>
      </div>}
      <textarea ref={input}
        aria-label="Blood source"
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        wrap="soft"
        value={source}
        onChange={event => change(event.currentTarget.value)}
        onCompositionStart={() => editor.current?.setAttribute('data-composing', '')}
        onCompositionEnd={endComposition}
        onBlur={endComposition}
        onScroll={event => syncScroll(editor.current, event.currentTarget)}
      />
    </div>
  )
}
