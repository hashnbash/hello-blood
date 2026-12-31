import { useEffect, useState } from 'react'
import type { Page } from '../course/pages.ts'
import { initialValues, inputFor, solved, validate, withValues, type Values } from '../course/model.ts'
import { loadEdits, loadSources, read, save } from '../storage.ts'
import { benchmarkSource, type Variant } from './benchmark.ts'
import { cliInputs } from './cli.ts'
import { checkSource, type Program } from './compiler.ts'
import { useExecution } from './useExecution.ts'
import type { Request } from './worker.ts'
import cliUrl from '../cli/report.wasm?url'
import loopUrl from '../bench/loop.wasm?url'
import formulaUrl from '../bench/formula.wasm?url'

export type Runner = ReturnType<typeof useRunner>

export function useRunner(page: Page, complete: () => void) {
  const { example, id, filename } = page
  const action = 'action' in example ? example.action : 'guided'
  const inputs = action === 'run' ? cliInputs : page.fields
  const supported = typeof WebAssembly === 'object' && typeof Worker === 'function'
  const compiler = supported && typeof DecompressionStream === 'function'
  const required = action === 'test' || action === 'package'
  const canToggle = compiler && !required && action !== 'bench'
  const [sourceMode, setSourceMode] = useState(() => required || (canToggle && read(`mode:${id}`) === 'source'))
  const live = sourceMode ? compiler : supported
  const [values, setValues] = useState(() => live ? loadEdits(id, inputs) : initialValues(inputs))
  const [variant, setVariant] = useState<Variant>(() => read(`mode:${id}`) === 'formula' ? 'formula' : 'loop')
  const [measurements, setMeasurements] = useState<Partial<Record<Variant, string>>>({})
  const original = page.bundle ?? { [filename]: page.source + '\n' }
  const [draft, setDraft] = useState(() => loadSources(id, page.sourceFiles))
  const guided = withValues(page.source, page.fields, values) + '\n'
  const starter = action === 'bench' ? benchmarkSource(original[filename], variant) : guided
  const files = { ...original, [filename]: starter, ...(sourceMode ? draft : {}) }
  const valid = sourceMode || inputs.every(f => !validate(f, values[f.name]))
  const { result, running, start, cancel } = useExecution()
  const [submitted, setSubmitted] = useState<{ files: Values; values: Values; check: boolean }>()
  const dirty = !!submitted && (
    Object.keys(files).some(name => files[name] !== submitted.files[name]) ||
    inputs.some(f => values[f.name] !== submitted.values[f.name])
  )
  const changed = Object.keys(files).some(name => files[name] !== original[name])
  const expected = result.state === 'success' && submitted?.check && changed && !dirty &&
    'edit' in example && !example.acceptAnyChange && !solved(example, result.output) ? example.target : undefined

  function edit(name: string, value: string) {
    if (value === values[name]) return
    if (running) cancel('empty')
    const next = { ...values, [name]: value }
    setValues(next)
    // After a source reset, a new guided edit can seed the editor again.
    if (!sourceMode && action === 'guided' && draft[filename] === original[filename]) {
      setDraft({})
      save(`source:${id}:${filename}`, null)
    }
    if (inputs.every(f => !validate(f, next[f.name]))) save(`edit:${id}`, JSON.stringify(next))
  }

  function editSource(file: string, text: string) {
    if (running) cancel('empty')
    setDraft(current => ({ ...current, [file]: text }))
    save(`source:${id}:${file}`, text)
  }

  function toggleMode() {
    cancel('empty')
    setSubmitted(undefined)
    save(`mode:${id}`, sourceMode ? null : 'source')
    setSourceMode(!sourceMode)
  }

  function chooseVariant(next: Variant) {
    if (variant === next) return
    if (running) cancel('empty')
    setVariant(next)
    save(`mode:${id}`, next)
  }

  function request(next: Values): Request {
    if (action === 'bench') {
      return { kind: 'benchmark', url: variant === 'loop' ? loopUrl : formulaUrl, variant }
    }
    if (!sourceMode) {
      const url = action === 'run' ? cliUrl : page.url
      if (!url) throw new Error('Missing lesson module. Download the source to run it locally.')
      return { kind: 'guided', url, input: inputFor(inputs, next) }
    }
    if (action === 'run') inputFor(inputs, next)
    const main = files[filename]
    const program: Program = action === 'package' ? { mode: 'package', main, greetings: files['greetings.blood'] }
      : action === 'run' ? { mode: 'cli', main, argument: next.argument, region: next.REPORT_REGION }
        : { mode: action === 'test' ? 'test' : 'program', main }
    checkSource(program)
    return { kind: 'source', program }
  }

  function run(check = true, next = values) {
    if (!live) return
    const snapshot = next === values ? files : original
    setSubmitted({ files: snapshot, values: next, check })
    start(() => request(next), output => {
      if (!check) return
      if ('edit' in example) {
        const meaningful = !example.acceptAnyChange || (sourceMode ? !!output.trim() : page.fields.some(f => {
          const value = next[f.name].trim()
          return value && value !== f.initial.trim()
        }))
        if (meaningful && solved(example, output)) complete()
      } else if (action === 'run' && !next.argument && output === 'Report region: east') complete()
      else if (action === 'bench') {
        const results = { ...measurements, [variant]: output }
        setMeasurements(results)
        if (results.loop && results.formula) complete()
      }
    })
  }

  function reset(file: string) {
    cancel('empty')
    setSubmitted(undefined)
    if (sourceMode) {
      editSource(file, original[file])
    } else if (action === 'bench') {
      chooseVariant('loop')
      setMeasurements({})
    } else {
      const defaults = initialValues(inputs)
      setValues(defaults)
      save(`edit:${id}`, null)
      run(false, defaults)
    }
  }

  // Load the small guided preview automatically. The compiler loads only on Run.
  useEffect(() => {
    if (!sourceMode && action !== 'bench') run(false)
  }, [sourceMode])

  return {
    action, live, result, running, cancel, dirty, edit, run, reset, values, files, valid, expected,
    sourceMode, canToggle, toggleMode, editSource, variant, chooseVariant, measurements,
  }
}
