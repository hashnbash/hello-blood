import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, Check, ChevronRight, Monitor, Search, X } from 'lucide-react'
import { pages, searchLessons, type Page } from '../course/pages.ts'
import { version } from '../course/model.ts'
import { isMac } from './Playground.tsx'

export function Dialog({ children, close, label, name }: {
  children: ReactNode; close: () => void; label: string; name: string
}) {
  const modal = useRef<HTMLDialogElement>(null)
  const backdropPressed = useRef(false)
  useLayoutEffect(() => {
    const element = modal.current!
    // Some browsers don't focus buttons activated with a pointer.
    if (document.activeElement === document.body && name === 'help-dialog') {
      document.querySelector<HTMLElement>('.help-button')?.focus({ preventScroll: true })
    }
    if (document.activeElement === document.body) {
      document.querySelector<HTMLElement>('.lessons-button')?.focus({ preventScroll: true })
    }
    element.showModal()
    element.querySelector<HTMLElement>('[data-initial-focus]')?.focus()
    // Close before the dialog is removed so the browser can restore focus.
    return () => element.close()
  }, [name])
  return <dialog className={name} ref={modal} aria-label={label}
    onCancel={event => { event.preventDefault(); close() }}
    onPointerDown={event => { backdropPressed.current = event.target === event.currentTarget }}
    onPointerUp={event => { if (event.target !== event.currentTarget) backdropPressed.current = false }}
    onClick={event => {
      if (backdropPressed.current && event.target === event.currentTarget) close()
      backdropPressed.current = false
    }}>
    <div className="dialog-content">
      <div className="dialog-header">
        <h2>{label}</h2>
        <button onClick={close} aria-label="Close" className="icon-button"><X size={20} /></button>
      </div>
      {children}
    </div>
  </dialog>
}

export function Directory({ page, completed, choose, local, help }: {
  page: Page; completed: Set<string>; choose: (index: number) => void
  local: boolean; help: () => void
}) {
  const [search, setSearch] = useState('')
  const [unfinished, setUnfinished] = useState(false)
  const [selectedId, setSelected] = useState(page.id)
  const searchInput = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const query = search.trim().toLowerCase()
  const matches = searchLessons(search).filter(p => !unfinished || !completed.has(p.id))
  const selected = Math.max(0, matches.findIndex(p => p.id === selectedId))
  const current = matches[selected]
  const finished = completed.size === pages.length

  function clearSearch() {
    setSearch('')
    setSelected(page.id)
    searchInput.current?.focus()
  }

  useEffect(() => {
    const element = list.current?.querySelector('[aria-selected="true"]')
    if (!element) return
    // A child layout effect would run before the parent dialog becomes visible.
    const frame = requestAnimationFrame(() => element.scrollIntoView({ block: 'nearest' }))
    return () => cancelAnimationFrame(frame)
  }, [current, query, unfinished])

  return <>
    <div className="search-box">
      <Search size={18} />
      <input ref={searchInput} placeholder="Search lessons and concepts…" aria-label="Search lessons"
        role="combobox" aria-expanded="true" aria-controls="lesson-options" aria-autocomplete="list"
        aria-activedescendant={current ? `option-${current.id}` : undefined} data-initial-focus
        value={search} onChange={e => { setSearch(e.target.value); setSelected('') }}
        onKeyDown={e => {
          if (!current || e.nativeEvent.isComposing) return
          if (e.key === 'Enter') {
            e.preventDefault()
            choose(current.index)
          }
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault()
            const step = e.key === 'ArrowUp' ? -1 : 1
            setSelected(matches[(selected + step + matches.length) % matches.length].id)
          }
        }} />
      {search && <button className="icon-button" onClick={clearSearch}
        aria-label="Clear search"><X size={16} /></button>}
    </div>
    <div className="filter-bar">
      <span className="progress-label">{completed.size} of {pages.length} complete</span>
      <label><input type="checkbox" checked={unfinished} onChange={e => {
        setUnfinished(e.target.checked)
        setSelected('')
      }} />Unfinished only</label>
    </div>
    <div className="lesson-list" ref={list}>
      {!matches.length && <div className="no-results" role="status">
        {finished && unfinished ? 'No unfinished lessons.' : 'No lessons match your search.'}
        <button onClick={() => { setUnfinished(false); clearSearch() }}>Show all lessons</button>
      </div>}
      <div role="listbox" id="lesson-options" aria-label="Lessons" hidden={!matches.length}>
        {Array.from(new Set(matches.map(item => item.chapter)), chapter =>
          <div key={chapter} role="group" aria-label={chapter}>
            <h3 aria-hidden="true">{chapter}</h3>
            {matches.filter(item => item.chapter === chapter).map(item =>
              <button key={item.id} role="option" aria-selected={current === item} tabIndex={-1}
                aria-current={item === page ? 'page' : undefined} id={`option-${item.id}`}
                onClick={() => choose(item.index)} className="lesson-option">
                <span className="option-number">{item.number}</span>
                <span>{item.title}</span>
                {completed.has(item.id) && <Check className="completed" size={16} aria-label="Completed" />}
                {page === item && <ChevronRight size={17} aria-label="Current lesson" />}
              </button>,
            )}
          </div>,
        )}
      </div>
    </div>
    <div className="directory-footer">
      <a href="/">All lessons</a>
      <span><Monitor size={15} />{local ? 'Saved in this browser' : 'Session only'}</span>
      <button onClick={help}>Tour help & shortcuts</button>
    </div>
  </>
}

export function Help({ reset, close, local }: { reset: () => void; close: () => void; local: boolean }) {
  const [confirmation, setConfirmation] = useState<'initial' | 'confirming' | 'cancelled'>('initial')
  const mod = isMac ? '⌘' : 'Ctrl'
  return <div className="help-content">
    <p>Select a code term to find its line. Change an underlined value or choose <strong>Edit source</strong> to edit the whole program. Each mode saves its own draft.</p>
    <p>Press <strong>Run</strong> to try your code. Matching the target output marks an exercise complete. For open-ended tasks, use <strong>Mark complete</strong>.</p>
    <p>Blood {version} runs in your browser. Source mode uses a subset of the standard library. Download the example to use the full toolchain.</p>
    <a className="text-link" href="https://github.com/anomalyco/blood#get-started" target="_blank" rel="noreferrer">
      Install Blood <ArrowUpRight size={15} />
    </a>
    <dl className="shortcuts">
      {[
        ['Search lessons', mod, 'K'],
        ['Run code', mod, 'Enter'],
        ['Previous / next lesson', '←', '→'],
        ['Tour help', '?'],
        ['Cancel edit or close dialog', 'Esc'],
      ].map(([description, ...keys]) => <div key={description}>
        <dt>{description}</dt><dd>{keys.map(key => <kbd key={key}>{key}</kbd>)}</dd>
      </div>)}
    </dl>
    <section className="settings">
      <h3>Progress</h3>
      {confirmation === 'confirming' ? <>
        <p>This clears your completed lessons and code edits in this browser. You’ll return to the lesson index.</p>
        <div className="confirm">
          <button className="button" autoFocus onClick={() => setConfirmation('cancelled')}>Cancel</button>
          <button className="button danger" onClick={() => { reset(); close() }}>Clear progress</button>
        </div>
      </> : <>
        <p>{local ? 'This browser saves your progress and edits.' : 'Storage is unavailable. Reloading clears your progress and edits.'}</p>
        <button autoFocus={confirmation === 'cancelled'} onClick={() => setConfirmation('confirming')}>Reset progress and edits</button>
      </>}
    </section>
  </div>
}
