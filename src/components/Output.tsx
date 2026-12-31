import { useState } from 'react'
import { ArrowUpRight, Laptop, Terminal, Trash2 } from 'lucide-react'
import type { Page } from '../course/pages.ts'
import { cliCommand } from '../runner/cli.ts'
import { sourcePosition } from '../runner/compiler.ts'
import type { Runner } from '../runner/useRunner.ts'
import { CopyButton } from './Files.tsx'
import { selectLocation } from './SourceEditor.tsx'

function Command({ text, label }: { text: string; label?: string }) {
  return <div className="local-command">
    <code>{text}</code>
    <CopyButton text={text} label={label ?? 'Copy command'} />
  </div>
}

function LocalInstructions({ page, runner }: { page: Page; runner: Runner }) {
  const { example } = page
  const cmd = 'edit' in example ? `blood run ${page.filename}`
    : example.action === 'bench' ? 'blood bench --samples 10'
      : example.action === 'test' ? `blood test --engine ${example.engine ?? 'vm'}`
        : example.action === 'package' ? 'blood run'
          : cliCommand(page.filename, runner.values)
  const note = page.bundle ? 'Unzip the download. In its folder, run:'
    : page.id === 'cli' ? 'Download the file. In its folder, run in Bash or Zsh:'
      : 'Download the source. In its folder, run:'
  return <section className="output local" aria-label="Local execution instructions">
    <div className="output-header">
      <h2><Laptop size={17} />Run locally</h2>
      <a target="_blank" rel="noreferrer" href="https://github.com/anomalyco/blood#get-started">
        Install Blood <ArrowUpRight size={14} />
      </a>
    </div>
    <p>{note}</p>
    <Command text={cmd} />
  </section>
}

function TestFailures({ report }: { report: string }) {
  return <div className="error test-failures">
    {report.split('\n').map((line, i) => {
      // Offer one-click copy only for a single, shell-safe Blood replay token.
      const replay = /^Replay locally: (blood test --engine vm --replay (?:'bt1_[\w .-]+'|bt1_[\w.-]+))$/.exec(line)
      if (replay) return <div className="replay" key={i}>
        <span>Replay locally</span>
        <Command text={replay[1]} label="Copy replay command" />
      </div>
      return <div key={i} className={/^(pass|skip) /.test(line) ? 'secondary' : undefined}>
        {line.replace(/: (assertion_failed(?:$|:))/, ':\n  $1')}
      </div>
    })}
  </div>
}

function Diagnostic({ message, page, runner, openFile }: {
  message: string; page: Page; runner: Runner; openFile: (file: string) => void
}) {
  if (runner.action === 'test' && /^(?:fail|pass|skip) /.test(message)) return <TestFailures report={message} />
  const location = /^\s*-->\s+src\/(main(?:_tests)?|greetings)\.blood:(\d+):(\d+)/m.exec(message)
  const file = location?.[1] === 'greetings' ? 'greetings.blood' : page.filename
  const text = message.replace(/^(\[\w+\] )?rejected /, '')
    .replaceAll(/src\/main(?:_tests)?\.blood/g, page.filename).replaceAll('src/greetings.blood', 'greetings.blood')
  const position = location && runner.sourceMode && !runner.dirty && file in runner.files &&
    sourcePosition(runner.files[file], Number(location[2]), Number(location[3]))
  if (!position) return <pre className="error">{text}</pre>
  const detail = text.split(/\n\s*-->/)[0].replace(/ at [\w-]+\.blood:\d+:\d+.*$/, '')
  const hint = text.split(/\n\s*hint: /)[1]
  return <pre className="error"><button className="diagnostic-position" onClick={() => {
    openFile(file)
    requestAnimationFrame(() => selectLocation(position))
  }}>{file}:{location[2]}:{location[3]}</button>{'\n'}{detail}{hint && `\n${hint}`}</pre>
}

function elapsed(ms: number) {
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`
  return `${ms < 0.1 ? '<0.1' : ms.toFixed(1)} ms`
}

function preview(runner: Runner) {
  const { result } = runner
  if (result.state === 'loading') {
    if (!runner.sourceMode) return 'Loading…'
    const { received, total } = result
    return <>Loading Blood…{received && <span aria-hidden="true">
      {' '}{(received / 1e6).toFixed(1)}{total && ` / ${(total / 1e6).toFixed(1)}`} MB
    </span>}</>
  }
  if (result.state === 'running') return runner.action === 'test' ? 'Running tests…' : 'Running…'
  if (result.state === 'stopped') return 'Run stopped.'
  if (runner.action === 'bench') return 'Run to measure 10 samples.'
  if (runner.action === 'test') return 'Press Run to see the test results.'
  if (runner.sourceMode) return 'Press Run to check your code and see its output.'
  return 'Run the code to see its output.'
}

export function Output({ page, runner, openFile }: {
  page: Page; runner: Runner; openFile: (file: string) => void
}) {
  const { live, result, running, dirty, expected, action } = runner
  const [local, setLocal] = useState(false)
  if (!live) return <LocalInstructions page={page} runner={runner} />
  const alternate = runner.variant === 'loop' ? 'formula' : 'loop'
  const comparison = runner.measurements[alternate]
  return <>
    <section className="output" aria-label="Program output">
      <div className="output-header">
        <h2><Terminal size={17} strokeWidth={2.1} />Output</h2>
        <div className="output-tools">
          {dirty && result.state !== 'empty' ? <span className="pending">Run to update</span>
            : result.state === 'success' && action !== 'bench' ? <span className="timing">{elapsed(result.elapsed)}</span> : null}
          <button aria-label="Local instructions" aria-expanded={local} data-tip="Run locally"
            className="icon-button tip" onClick={() => setLocal(!local)}><Laptop size={17} /></button>
          <button aria-label="Clear output" data-tip="Clear output" className="icon-button tip"
            onClick={() => runner.cancel('empty')} disabled={running || result.state === 'empty'}><Trash2 size={16} /></button>
        </div>
      </div>
      <div className="result" role="status" aria-live="polite" aria-atomic="true">
        {result.state === 'success' ? <>
          {(result.output || !result.stderr) &&
            <pre className="terminal-line">{action === 'bench' && `${dirty ? alternate : runner.variant} · `}{result.output || <span className="secondary">No output</span>}</pre>}
          {result.stderr && <pre className="stderr"><span>Standard error</span>{result.stderr}</pre>}
          {expected && <pre className="expected"><span>Expected</span>{expected}</pre>}
          {comparison && !dirty && <pre className="comparison">{alternate} · {comparison.split('\n')[1]}</pre>}
        </> : result.state === 'error' ? <>
          {result.output && <pre className="prior-output">{result.output}</pre>}
          <Diagnostic message={result.message} page={page} runner={runner} openFile={openFile} />
        </>
          : <span className="secondary">{preview(runner)}</span>}
      </div>
    </section>
    {local && <LocalInstructions page={page} runner={runner} />}
  </>
}
