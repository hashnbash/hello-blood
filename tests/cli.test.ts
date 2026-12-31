import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { cliFingerprint, cliFingerprintSection } from '../scripts/cli.ts'
import { cliCommand, cliInputs } from '../src/runner/cli.ts'
import { initialValues } from '../src/course/model.ts'
import { execute } from '../src/runner/wasi.ts'

const bytes = readFileSync(new URL('../src/cli/report.wasm', import.meta.url))
const module = new WebAssembly.Module(bytes)

test('the local command reproduces the selected settings as literal arguments', () => {
  assert.equal(cliCommand('cli.blood', initialValues(cliInputs)), 'REPORT_REGION=east blood run cli.blood -- west')
  assert.equal(cliCommand('cli.blood', { argument: '', REPORT_REGION: '' }), 'env -u REPORT_REGION blood run cli.blood')
  assert.equal(cliCommand('cli.blood', { argument: 'it’s $HOME', REPORT_REGION: "O'Brien" }),
    "REPORT_REGION='O'\\''Brien' blood run cli.blood -- 'it’s $HOME'")
})

test('CLI Wasm matches the lesson and browser wrapper and imports only shared WASI functions', () => {
  const fingerprints = WebAssembly.Module.customSections(module, cliFingerprintSection)
  assert.equal(fingerprints.length, 1)
  assert.deepEqual(Buffer.from(fingerprints[0]), cliFingerprint(), 'Rebuild the CLI lesson Wasm.')
  assert.deepEqual(WebAssembly.Module.imports(module).map(entry =>
    `${entry.module}.${entry.name}:${entry.kind}`).sort(), [
    'wasi_snapshot_preview1.fd_read:function',
    'wasi_snapshot_preview1.fd_write:function',
    'wasi_snapshot_preview1.proc_exit:function',
  ])
  assert.doesNotMatch(bytes.toString('latin1'), /\/(?:Users|home|private|tmp|var\/folders|Volumes|opt\/homebrew)\/|[A-Z]:\\(?:Users|Windows)\\/i)
})

test('CLI reads the first argument, falls back to the environment, then defaults to local', () => {
  assert.equal(execute(module, 'west\neast\n.'), 'Report region: west')
  assert.equal(execute(module, '\neast\n.'), 'Report region: east')
  assert.equal(execute(module, '\n\n.'), 'Report region: local')
  assert.equal(execute(module, 'west\n\n.'), 'Report region: west')
})

test('CLI preserves Unicode and exact text and requires the stdin sentinel', () => {
  const region = '西日本🩸 = café ${name}'
  const arg = '  東日本🗺️ café 🇨🇦  '
  assert.equal(execute(module, `${arg}\n${region}\n.`), `Report region: ${arg}`)
  assert.equal(execute(module, `\n${region}\n.`), `Report region: ${region}`)
  assert.equal(execute(module, `\n${'🩸'.repeat(96)}\n.`), `Report region: ${'🩸'.repeat(96)}`)
  assert.throws(() => execute(module, 'west\neast\n'), /runtime check/i)
})
