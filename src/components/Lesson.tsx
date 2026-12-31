import { useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, List, Minus, Plus, Square, SquareCheck } from 'lucide-react'
import { pages, type Page } from '../course/pages.ts'
import { useRunner } from '../runner/useRunner.ts'
import { Inline, type Location } from './Inline.tsx'
import { Playground } from './Playground.tsx'

export function Lesson({ page, done, setDone, navigate, openLessons }: {
  page: Page; done: boolean; setDone: (value: boolean) => void
  navigate: (index: number) => void; openLessons: () => void
}) {
  const [location, emphasize] = useState<Location | null>(null)
  const [file, setFile] = useState(page.filename)
  const [hint, setHint] = useState(false)
  const runner = useRunner(page, () => setDone(true))
  const editing = runner.sourceMode && file !== 'package.blood'
  const source = editing ? runner.files[file] : page.bundle ? runner.files[file].trimEnd() : page.source
  function openFile(name: string) {
    emphasize(null)
    setFile(name)
  }
  const links = { page, source, file, files: runner.files, openFile, emphasize, sourceMode: runner.sourceMode, live: runner.live }
  const previous = pages[page.index - 1]
  const next = pages[page.index + 1]
  const titleSize = page.title.length > 26 ? 'long' : page.title.length > 16 ? 'medium' : ''

  return <>
    <main className="lesson" id="lesson" aria-labelledby="page-title">
      <article className="concept">
        <div className="eyebrow">
          <span><span className="sr-only">Lesson </span><b>{page.number}</b> / {pages.length}</span>
          <span className="eyebrow-rule" aria-hidden="true" />{page.chapter}
        </div>
        <h1 id="page-title" className={titleSize} tabIndex={-1}>{page.title}</h1>
        <div className="prose">
          {page.body.map((text, i) => <p key={i}><Inline text={text} links={links} /></p>)}
        </div>
        <section className="practice">
          <div className="practice-title">
            <h2>Exercise</h2>
            <button className="hint-button" aria-expanded={hint} aria-controls="hint" onClick={() => setHint(!hint)}>
              {hint ? <Minus size={14} /> : <Plus size={14} />}{hint ? 'Hide hint' : 'Hint'}
            </button>
          </div>
          <p><Inline text={page.challenge} links={links} /></p>
          <p id="hint" hidden={!hint}><Inline text={page.hint} links={links} /></p>
        </section>
      </article>
      <Playground page={page} file={file} openFile={openFile} source={source} location={location}
        runner={runner} clearLocation={() => emphasize(null)} />
    </main>
    <footer className="lesson-footer">
      <div className="lesson-actions">
        <button className="complete-button" aria-pressed={done} onClick={() => setDone(!done)}>
          {done ? <SquareCheck size={17} /> : <Square size={17} />}
          {done ? 'Completed' : 'Mark complete'}
        </button>
        <span className="divider" />
        <a className="reference" href={page.docs} target="_blank" rel="noreferrer">
          Reference <ArrowUpRight size={15} />
        </a>
      </div>
      <nav aria-label="Lesson navigation">
        <button id="previous-lesson" className="button prev" disabled={!previous} onClick={() => navigate(previous.index)}
          aria-label="Previous lesson" title={previous?.title}><ArrowLeft size={17} /><span>Previous</span></button>
        {next ? <button id="next-lesson" className="button next" onClick={() => navigate(next.index)} title={next.title}>
          <span className="next-label">Next lesson</span>
          <span className="next-title">{next.title}</span><ArrowRight size={18} />
        </button> : <button id="all-lessons" className="button next" onClick={openLessons}>All lessons <List size={18} /></button>}
      </nav>
    </footer>
  </>
}
