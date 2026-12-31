import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronDown, Command, CornerDownLeft, LoaderCircle, Play, RotateCcw, SlidersHorizontal, Square, SquarePen } from 'lucide-react'
import type { Page } from '../course/pages.ts'
import type { Runner } from '../runner/useRunner.ts'
import { BloodIcon } from './BrandIcons.tsx'
import { Code } from './Code.tsx'
import { CopyButton, DownloadButton } from './Files.tsx'
import type { Location } from './Inline.tsx'
import { Output } from './Output.tsx'
import { SourceEditor } from './SourceEditor.tsx'

export const isMac = /Mac|iPad|iPhone/.test(navigator.platform)

function Options({ runner, run }: { runner: Runner; run: () => void }) {
  if (runner.action === 'bench') return <div className="run-options variants" role="group" aria-label="Implementation">
    {(['loop', 'formula'] as const).map(variant => <button key={variant}
      aria-pressed={runner.variant === variant} onClick={() => runner.chooseVariant(variant)}>
      {variant === 'loop' ? 'Loop' : 'Formula'}
    </button>)}
  </div>
  if (runner.action === 'run') return <div className="run-options cli-options">
    {['argument', 'REPORT_REGION'].map(name => <label key={name}>
      {name === 'argument' ? 'Argument' : name}
      <input autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
        data-field={name} value={runner.values[name]} placeholder="Omitted" maxLength={96}
        onChange={event => runner.edit(name, event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault()
            run()
          }
        }} />
    </label>)}
  </div>
  return null
}

export function Playground({ page, file, openFile, source, location, runner, clearLocation }: {
  page: Page; location: Location | null; runner: Runner; clearLocation: () => void
  file: string; openFile: (name: string) => void; source: string
}) {
  const [resets, setResets] = useState<Record<string, number>>({})
  const resetKey = resets[file] ?? 0
  const panel = useRef<HTMLElement>(null)
  const revealOutput = useRef<'start' | number | null>(null)
  const { live, files, running, values, edit, run, valid, sourceMode, canToggle } = runner
  const editing = sourceMode && file !== 'package.blood'
  const stopping = running && (sourceMode || runner.action === 'bench')
  const extension = file.lastIndexOf('.')

  function runNow() {
    if (!live || running) return
    if (window.matchMedia('(max-width: 820px)').matches) revealOutput.current = 'start'
    run()
  }

  // A multiline result can be taller than the loading message. Reveal it
  // after layout unless the learner scrolled away while the program ran.
  useLayoutEffect(() => {
    const before = revealOutput.current
    if (before === null) return
    const { state } = runner.result
    if (state === 'empty' || state === 'stopped' || (before !== 'start' && before !== window.scrollY)) {
      revealOutput.current = null
      return
    }
    panel.current?.querySelector('.output')?.scrollIntoView({ block: 'nearest' })
    revealOutput.current = running ? window.scrollY : null
  }, [runner.result, running])

  function reset() {
    revealOutput.current = null
    clearLocation()
    setResets({ ...resets, [file]: resetKey + 1 })
    runner.reset(file)
    panel.current?.querySelector('.editor:not([hidden])')?.scrollTo({ top: 0, left: 0 })
  }

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.isComposing || event.defaultPrevented || document.querySelector('dialog[open]')) return
      if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        runNow()
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  })

  const toggleLabel = sourceMode ? 'Guided mode' : 'Edit source'
  return <section className="playground" aria-label="Code example" ref={panel}>
    <div className="toolbar">
      <div className="file-name">
        <BloodIcon /><span title={file}>{file.slice(0, extension)}<wbr />{file.slice(extension)}</span>
        {page.bundle && <>
          <ChevronDown size={15} />
          <select aria-label="Package file" value={file} onChange={e => openFile(e.target.value)}>
            {Object.keys(files).map(name => <option key={name}>{name}</option>)}
          </select>
        </>}
      </div>
      <div className="toolbar-actions">
        {canToggle && <button className="mode-button tip" aria-label={toggleLabel} data-tip={toggleLabel}
          onClick={() => { clearLocation(); runner.toggleMode() }}>
          {sourceMode ? <SlidersHorizontal size={16} /> : <SquarePen size={16} />}
          <span>{toggleLabel}</span>
        </button>}
        {(live || editing) && <button aria-label="Reset code" data-tip={page.bundle ? 'Reset file' : 'Reset code'}
          disabled={sourceMode && !editing} className="tip icon-button" onClick={reset}>
          <RotateCcw key={resetKey} size={17} className={resetKey ? 'rewinding' : ''} />
        </button>}
        <CopyButton key={`${file}-${sourceMode}`} text={files[file]} disabled={!valid} />
        <DownloadButton page={page} files={files} prominent={!live} disabled={!valid} />
        {live && <button className="button run" onClick={stopping ? () => runner.cancel() : runNow}
          aria-label={stopping ? 'Stop run' : 'Run code'} aria-keyshortcuts={stopping ? undefined : 'Control+Enter Meta+Enter'}
          disabled={running && !stopping}>
          {stopping ? <Square fill="currentColor" size={13} />
            : running ? <LoaderCircle className="spin" size={15} /> : <Play fill="currentColor" size={14} strokeWidth={2.3} />}
          {stopping ? 'Stop' : 'Run'}
          {!stopping && <kbd aria-hidden="true">{isMac ? <Command size={12} /> : 'Ctrl'}<CornerDownLeft size={13} /></kbd>}
        </button>}
      </div>
    </div>
    {live && <Options runner={runner} run={runNow} />}
    <span id="edit-help" className="sr-only">Edit underlined values. Press Enter to run or Escape to cancel an edit.</span>
    {sourceMode && page.sourceFiles.map(name =>
      <SourceEditor key={`${name}-${resets[name] ?? 0}`} hidden={file !== name}
        source={files[name]} location={file === name ? location : null}
        change={text => { clearLocation(); runner.editSource(name, text) }} />,
    )}
    {!editing && <Code key={`${file}-${runner.variant}`} source={source} fields={live ? page.fields : []}
      values={values} edit={edit} run={runNow} location={location} />}
    <Output page={page} runner={runner} openFile={openFile} />
  </section>
}
