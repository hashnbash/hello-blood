import { useRef, useState, type MouseEvent } from 'react'
import { ArrowRight, Check, Search, X } from 'lucide-react'
import { chapters, sections } from '../course/index.ts'
import { version } from '../course/model.ts'
import { pages, searchLessons, type Page } from '../course/pages.ts'
import { isMac } from './Playground.tsx'

export type CatalogState = { search: string; section: string; focus: string }

interface CatalogProps {
  last: string | null
  completed: Set<string>
  navigate: (index: number, state: CatalogState) => void
  help: () => void
}

export function Catalog({ last, completed, navigate, help }: CatalogProps) {
  const [search, setSearch] = useState<string>(history.state?.search ?? '')
  const [section, setSection] = useState<string>(history.state?.section ?? '')
  const input = useRef<HTMLInputElement>(null)
  const lastPage = pages.find(page => page.id === last)
  const resume = lastPage && completed.has(lastPage.id)
    ? pages.find(p => p.index > lastPage.index && !completed.has(p.id)) ?? pages.find(p => !completed.has(p.id))
    : lastPage
  const start = resume ?? pages[0]
  const matches = searchLessons(search).filter(p =>
    !section || (section === 'Unfinished' ? !completed.has(p.id) : p.section === section),
  )
  const chaptersShown = new Set(matches.map(p => p.chapter))

  function open(event: MouseEvent<HTMLAnchorElement>, lesson: Page) {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(lesson.index, { search, section, focus: event.currentTarget.id })
  }

  function clearSearch() {
    setSearch('')
    input.current?.focus()
  }

  return <main className="catalog" aria-labelledby="page-title">
    <div className="catalog-intro">
      <div>
        <h1 id="page-title" tabIndex={-1}>Learn <span>Blood</span> by example</h1>
        <p>{pages.length} lessons in {chapters.length} chapters. Edit and run code in your browser.</p>
      </div>
      <a className="start-link" href={start.href} id="start-link" onClick={event => open(event, start)}>
        {resume ? <><span>Continue</span>{resume.title}</> : 'Start the tour'} <ArrowRight size={19} />
      </a>
    </div>

    <div className="catalog-tools">
      <div className="topic-filter" role="group" aria-label="Filter lessons">
        {['', ...sections.map(s => s.title), 'Unfinished'].map(name =>
          <button key={name} aria-pressed={section === name} onClick={() => setSection(name)}>
            {name || 'All lessons'}
          </button>,
        )}
      </div>
      <div className="search-box" role="search">
        <Search size={17} />
        <input ref={input} id="catalog-search" aria-label="Search lessons" placeholder="Search lessons"
          value={search} autoCapitalize="off" autoComplete="off" spellCheck={false}
          onChange={e => setSearch(e.target.value)}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Escape') {
              if (search) clearSearch()
              else input.current?.blur()
            }
            if (e.key === 'Enter' && matches.length) {
              document.getElementById(`open-${matches[0].id}`)?.click()
            }
            if (e.key === 'ArrowDown' && matches.length) {
              e.preventDefault()
              document.getElementById(`open-${matches[0].id}`)?.focus()
            }
          }} />
        {search ? <button className="icon-button" aria-label="Clear search" onClick={clearSearch}><X size={16} /></button>
          : <kbd aria-hidden="true">{isMac ? '⌘' : 'Ctrl'} K</kbd>}
      </div>
    </div>

    <div className="sr-only" role="status">{matches.length} {matches.length === 1 ? 'lesson' : 'lessons'}</div>
    {!matches.length && <div className="no-results">
      {section === 'Unfinished' && completed.size === pages.length ? 'No unfinished lessons.' : 'No lessons match this search.'}
      <button onClick={() => { setSection(''); clearSearch() }}>Show all lessons</button>
    </div>}
    <div className="chapters">
      {Array.from(chaptersShown, chapter => {
        const lessons = matches.filter(p => p.chapter === chapter)
        const heading = `chapter-${lessons[0].id}`
        return <section key={chapter} aria-labelledby={heading}>
          <h2 id={heading}>{chapter}</h2>
          <ol>
            {lessons.map(page => <li key={page.id} value={page.index + 1}>
              <a className="lesson-link" id={`open-${page.id}`} href={page.href} onClick={event => open(event, page)}>
                <span className="lesson-number">{page.number}</span>
                <span className="lesson-name">{page.title}</span>
                {completed.has(page.id) && <span className="completed"><Check size={15} /><span className="sr-only">Completed</span></span>}
                <ArrowRight size={16} className="link-arrow" />
              </a>
            </li>)}
          </ol>
        </section>
      })}
    </div>
    <footer className="catalog-footer">
      <span>Blood {version}</span>
      <button onClick={help}>Tour help & shortcuts</button>
    </footer>
  </main>
}
