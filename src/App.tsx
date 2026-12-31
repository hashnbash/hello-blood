import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpRight, Keyboard, List, Moon, Sun } from 'lucide-react'
import { pages } from './course/pages.ts'
import { version } from './course/model.ts'
import { isReset, onStorageChange, read, save, usingMemory } from './storage.ts'
import { BloodIcon, GitHub } from './components/BrandIcons.tsx'
import { Catalog, type CatalogState } from './components/Catalog.tsx'
import { Ink } from './components/Ink.tsx'
import { Dialog, Directory, Help } from './components/Dialogs.tsx'
import { Lesson } from './components/Lesson.tsx'
import { isMac } from './components/Playground.tsx'

type Modal = 'lessons' | 'help' | null

function currentIndex() {
  const path = location.pathname.replace(/\/$/, '')
  return pages.find(p => p.href === path)?.index ?? null
}

function getCompleted() {
  return new Set(pages.filter(p => read(`done:${p.id}`) === '1').map(p => p.id))
}

function getTheme() {
  return read('theme') === 'light' ? 'light' : 'dark'
}

function changeRoute(path: string, replace: boolean, catalog?: CatalogState) {
  const step = history.state?.step ?? 0
  try {
    if (catalog) history.replaceState({ ...catalog, step, scroll: window.scrollY }, '')
    if (replace) history.replaceState({ step }, '', path)
    else history.pushState({ step: step + 1, focus: 'page-title' }, '', path)
    return true
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'SecurityError')) throw error
    // The static route still works if a browser rate-limits history writes.
    if (replace) location.replace(path)
    else location.assign(path)
    return false
  }
}

export function App() {
  const [index, setIndex] = useState(currentIndex)
  const [completed, setCompleted] = useState(getCompleted)
  const [last, setLast] = useState(() => read('last'))
  const [theme, setTheme] = useState(getTheme)
  const [modal, setModal] = useState<Modal>(null)
  const [local, setLocal] = useState(() => !usingMemory())
  const [generation, setGeneration] = useState(0)
  const returnPoints = useRef<{ focus: string; scroll: number }[]>([])
  const page = index === null ? undefined : pages[index]
  const dark = theme === 'dark'
  const themeLabel = `Switch to ${dark ? 'light' : 'dark'} theme`
  const openLessons = () => {
    if (page) setModal('lessons')
    else {
      setModal(null)
      requestAnimationFrame(() => document.querySelector<HTMLInputElement>('#catalog-search')?.select())
    }
  }

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0a0a0a' : '#f9f8f4')
  }, [theme, dark])

  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (onStorageChange(event)) {
        setCompleted(getCompleted())
        setTheme(getTheme())
        setLast(read('last'))
        if (isReset(event)) setGeneration(n => n + 1)
      }
    }
    const warn = () => setLocal(false)
    const back = () => { setIndex(currentIndex()); setModal(null) }
    window.addEventListener('storage', refresh)
    window.addEventListener('storage-unavailable', warn)
    window.addEventListener('popstate', back)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener('storage-unavailable', warn)
      window.removeEventListener('popstate', back)
    }
  }, [])

  useLayoutEffect(() => {
    const path = page?.href ?? '/'
    if (location.pathname !== path && !changeRoute(path, true)) return
    document.title = page ? `${page.title} · Hello Blood` : 'Hello Blood — Learn Blood by example'
    if (page) {
      save('last', page.id)
      setLast(page.id)
    }
    const saved = page && returnPoints.current[history.state?.step ?? 0]
    const { focus, scroll = 0 } = saved ?? history.state ?? {}
    if (focus) {
      const target = document.getElementById(focus) ?? document.getElementById('page-title')
      target?.focus({ preventScroll: true })
    }
    window.scrollTo(0, scroll)
  }, [page])

  function navigate(next: number | null, catalog?: CatalogState) {
    if (next !== null && !pages[next]) return
    setModal(null)
    if (next === index) return
    // WebKit limits history writes during rapid navigation. Keep lesson return
    // points in this tab, discarding forward entries when the path branches.
    const step = history.state?.step ?? 0
    returnPoints.current.length = step
    if (page) {
      const focus = modal === 'lessons' ? 'lesson-picker' : document.activeElement?.id || 'page-title'
      returnPoints.current[step] = { focus, scroll: window.scrollY }
    }
    if (changeRoute(next === null ? '/' : pages[next].href, false, catalog)) setIndex(next)
  }

  function setDone(value: boolean) {
    if (!page || completed.has(page.id) === value) return
    save(`done:${page.id}`, value ? '1' : null)
    setCompleted(old => {
      const copy = new Set(old)
      if (value) copy.add(page.id)
      else copy.delete(page.id)
      return copy
    })
  }

  function reset() {
    for (const p of pages) {
      save(`done:${p.id}`, null)
      save(`edit:${p.id}`, null)
      for (const name of p.sourceFiles) save(`source:${p.id}:${name}`, null)
      save(`mode:${p.id}`, null)
    }
    setCompleted(new Set())
    setLast(null)
    save('last', null)
    save('reset', Date.now().toString())
    setGeneration(n => n + 1)
    returnPoints.current = []
    if (!changeRoute('/', true)) return
    setIndex(null)
    window.scrollTo(0, 0)
  }

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey) return
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (modal === 'lessons') setModal(null)
        else openLessons()
        return
      }
      if (modal || event.metaKey || event.ctrlKey ||
        event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement ||
        (event.target instanceof HTMLElement && event.target.isContentEditable)) return
      if (event.key === '?') setModal('help')
      if (event.key === '/') { event.preventDefault(); openLessons() }
      if (index === null || event.shiftKey || (event.target as HTMLElement)?.closest?.('.editor')) return
      if (event.key === 'ArrowRight') navigate(index + 1)
      if (event.key === 'ArrowLeft') navigate(index - 1)
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  })

  return <>
    <header className="masthead">
      <div className="container topbar">
        <a className="brand" href="/" aria-label="Hello Blood home"
          onClick={e => { if (page && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); navigate(null) } }}>
          <BloodIcon />Hello Blood
        </a>
        <Ink />
        <div className="tools">
          {page && <button id="lesson-picker" className="lessons-button" aria-haspopup="dialog" aria-expanded={modal === 'lessons'}
            onClick={openLessons} aria-keyshortcuts="Control+k Meta+k">
            <List size={17} />Lessons <kbd aria-hidden="true">{isMac ? '⌘' : 'Ctrl'} K</kbd>
          </button>}
          <a className="version" href="https://blood-lang.org/" target="_blank" rel="noreferrer">
            Blood {version}<ArrowUpRight size={14} />
          </a>
          <span className="divider" />
          <button className="icon-button tip help-button" data-tip="Tour help & shortcuts" aria-label="Tour help and keyboard shortcuts"
            aria-haspopup="dialog" onClick={() => setModal('help')}><Keyboard size={20} /></button>
          <button className="icon-button tip theme-button" aria-label={themeLabel} data-tip={themeLabel}
            onClick={() => {
              const mode = dark ? 'light' : 'dark'
              setTheme(mode)
              save('theme', mode)
            }}>
            {dark ? <Sun size={20} /> : <Moon size={19} />}
          </button>
          <a className="icon-button tip github" aria-label="Hello Blood on GitHub" data-tip="Hello Blood on GitHub"
            href="https://github.com/hashnbash/hello-blood" rel="noreferrer" target="_blank"><GitHub /></a>
        </div>
      </div>
    </header>
    <div className={`container ${page ? 'tour' : 'home'}`}>
      {!local && <p role="status" className="storage-warning">Browser storage is unavailable. Your progress will last until you reload.</p>}
      {page ? <Lesson key={`${page.id}-${generation}`} page={page} done={completed.has(page.id)}
        setDone={setDone} navigate={navigate} openLessons={() => navigate(null)} />
        : <Catalog key={generation} last={last} completed={completed} navigate={navigate} help={() => setModal('help')} />}
    </div>
    {page && modal === 'lessons' && <Dialog name="directory" label="Lessons" close={() => setModal(null)}>
      <Directory page={page} completed={completed} choose={navigate} local={local} help={() => setModal('help')} />
    </Dialog>}
    {modal === 'help' && <Dialog name="help-dialog" label="Tour help & shortcuts" close={() => setModal(null)}>
      <Help close={() => setModal(null)} reset={reset} local={local} />
    </Dialog>}
  </>
}
