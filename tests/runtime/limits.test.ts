import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { programInput } from '../../src/runner/compiler.ts'
import { execute, executeWithStreams } from '../../src/runner/wasi.ts'

const compiler = gunzipSync(readFileSync('src/engine/blood.bin'))
const library = gunzipSync(readFileSync('src/engine/library.bin'))
const module = new WebAssembly.Module(compiler)

function run(body: string, mode: 'program' | 'test' = 'program') {
  return execute(module, programInput(library, { mode, main: `namespace example_run\n${body}\n` }))
}

test('the compiler accepts only its matching library and imports only standard streams and exit', () => {
  assert.deepEqual(WebAssembly.Module.imports(module).map(i => `${i.module}.${i.name}:${i.kind}`).sort(), [
    'wasi_snapshot_preview1.fd_read:function',
    'wasi_snapshot_preview1.fd_write:function',
    'wasi_snapshot_preview1.proc_exit:function',
  ])
  const changed = new Uint8Array(library)
  changed[0] ^= 1
  assert.throws(() => execute(module, programInput(changed, { mode: 'program', main: 'x' })), /library mismatch/)
})

test('the official parser and checker report source locations for syntax and type errors', () => {
  assert.throws(() => run('pub fn main() { let n = }'), /--> src\/main\.blood:2:/)
  assert.throws(() => run('pub fn main() { let n: u64 = false; assert n == 0 }'), /type_mismatch.*src\/main\.blood:2:/)
  assert.throws(() => run('priv fn main() {}'), /public entry point/)
  assert.throws(() => run('pub fn main() -> str { "text" }'), /return \(\) or a u8/)
})

test('programs can finish silently, return an exit status or fail a runtime check', () => {
  assert.equal(run('pub fn main() {}'), '')
  assert.equal(run('pub fn main() -> u8 { 0 }'), '')
  assert.throws(() => run('pub fn main() -> u8 { 9 }'), /exited with status 9/)
  assert.throws(() => run('pub fn main() { assert false }'), /assertion_failed/)
  assert.throws(() => run('priv struct Bad {}\npub fn main() fails { Bad } { fail Bad {} }'), /unhandled error: example_run\.Bad/)
  assert.throws(() => run(`priv enum SoldOut { Empty }
    pub fn main() fails { std.sys.IoError, SoldOut } { fail SoldOut.Empty }`), /unhandled error: example_run\.SoldOut/)
})

test('the VM bounds program output and execution, including inside a test', () => {
  assert.throws(() => run(`pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    for _ in 0..1025 {
      std.sys.Stdio.write_out("${'x'.repeat(64)}")?
    }
  }`), /64 KiB/)
  assert.throws(() => run('pub fn main() { while true {} }'), /step_budget_exceeded/)
  assert.throws(() => run('test "bounded" { while true {} }', 'test'), /bounded: step_budget_exceeded/)
})

test('standard streams stay separate and retain writes before a trap or exit', () => {
  const body = `pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    std.sys.Stdio.write_out("Calculating area\\n")?
    std.sys.Stdio.write_err_bytes("⚠ ")?
    std.sys.Stdio.eprintln("width is zero")
  }`
  const input = programInput(library, { mode: 'program', main: `namespace example_run\n${body}` })
  assert.deepEqual(executeWithStreams(module, input), { output: 'Calculating area', stderr: '⚠ width is zero' })
  assert.throws(() => run(body.replace(/\n  }$/, '\n    assert false\n  }')), {
    message: /⚠ width is zero\nRuntime check: assertion_failed/,
    output: 'Calculating area',
  })
  const exit = body.replace('main()', 'main() -> u8').replace(/\n  }$/, '\n    7u8\n  }')
  assert.throws(() => run(exit), { message: /exited with status 7/, output: 'Calculating area' })
})

test('dbg returns the original value and stays silent on the WebAssembly target', () => {
  const main = `namespace example_run
pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    let n = dbg(2u64 + 3u64)
    std.sys.Stdio.write_out("Sum: $n\\n")?
}`
  const input = programInput(library, { mode: 'program', main })
  assert.deepEqual(executeWithStreams(module, input), { output: 'Sum: 5', stderr: '' })
})

test('test mode requires one to sixteen test declarations', () => {
  assert.throws(() => run('pub fn main() {}', 'test'), /at least one test/)
  const cases = Array.from({ length: 17 }, (_, index) => `test "example ${index}" { assert true }`)
  assert.throws(() => run(cases.join('\n'), 'test'), /up to 16 tests/)
})
