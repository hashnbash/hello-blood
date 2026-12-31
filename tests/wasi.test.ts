import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { modulePath, readSource } from '../scripts/source.ts'
import { chapters } from '../src/course/index.ts'
import { fieldsFor, inputFor, type Values } from '../src/course/model.ts'
import { execute, executeWithStreams } from '../src/runner/wasi.ts'

function loadLesson(id: string) {
  const lesson = chapters.flatMap(chapter => chapter.lessons).find(lesson => lesson.id === id)
  assert(lesson && 'edit' in lesson.example, `Expected a live lesson: ${id}`)
  const fields = fieldsFor(readSource(lesson), lesson.example)
  const module = new WebAssembly.Module(readFileSync(modulePath(lesson)))
  return (values: Values) => execute(module, inputFor(fields, values))
}

test('lesson stdin preserves Unicode, Blood literal metacharacters, and empty values', () => {
  const greet = loadLesson('hello-blood')
  const name = 'Zoë "💧" \\${name}'
  assert.equal(greet({ name }), `Hello, ${name} 🩸`)
  assert.equal(greet({ name: '' }), 'Hello,  🩸')
  assert.equal(loadLesson('utf8')({ text: 'e\u0301𐐷💧' }), '11 bytes, 4 scalars')
})

test('a checked arithmetic trap is surfaced and the same module can run again', () => {
  const run = loadLesson('arithmetic')
  assert.throws(() => run({ books: '24', size: '0' }), /runtime check/i)
  assert.equal(run({ books: '24', size: '6' }), '4 boxes, 0 left')
})

// Small WASI guest: _start writes "A\n", overwrites A in linear memory, then
// returns or calls proc_exit. All section sizes and immediates fit in one byte.
function writeModule(fd: 1 | 2, status?: 0 | 1): WebAssembly.Module {
  function name(text: string) {
    return [text.length, ...new TextEncoder().encode(text)]
  }
  function section(id: number, bytes: number[]) {
    return [id, bytes.length, ...bytes]
  }

  const wasi = name('wasi_snapshot_preview1')
  const start = [
    0, // No locals.
    0x41, fd, 0x41, 0, 0x41, 1, 0x41, 12, 0x10, 0, 0x1a, // drop(fd_write(fd, 0, 1, 12))
    0x41, 8, 0x41, 33, 0x3a, 0, 0, // i32.store8(8, '!').
    ...(status === undefined ? [] : [0x41, status, 0x10, 1]), // proc_exit(status).
    0x0b,
  ]
  return new WebAssembly.Module(Uint8Array.from([
    0, 97, 115, 109, 1, 0, 0, 0, // Magic and version.
    ...section(1, [
      3, 0x60, 4, 0x7f, 0x7f, 0x7f, 0x7f, 1, 0x7f, // (i32, i32, i32, i32) -> i32
      0x60, 1, 0x7f, 0, // (i32) -> ()
      0x60, 0, 0, // () -> ()
    ]),
    ...section(2, [2, ...wasi, ...name('fd_write'), 0, 0, ...wasi, ...name('proc_exit'), 0, 1]),
    ...section(3, [1, 2]), // One defined function with type index 2.
    ...section(5, [1, 0, 1]), // One memory with a one-page minimum.
    ...section(7, [2, ...name('memory'), 2, 0, ...name('_start'), 0, 2]),
    ...section(10, [1, start.length, ...start]),
    ...section(11, [
      1, 0, 0x41, 0, 0x0b, 10, // One active segment: 10 bytes at offset zero.
      8, 0, 0, 0, 2, 0, 0, 0, // Iovec: base 8, length 2.
      65, 10, // A followed by a newline.
    ]),
  ]))
}

test('each run gets fresh linear memory and stdout', () => {
  const module = writeModule(1)
  assert.equal(execute(module, ''), 'A')
  assert.equal(execute(module, ''), 'A')
})

test('stderr stays separate from exercise output and traps retain prior stdout', () => {
  assert.equal(execute(writeModule(1, 0), ''), 'A')
  assert.equal(execute(writeModule(2, 0), ''), '')
  assert.deepEqual(executeWithStreams(writeModule(2, 0), ''), { output: '', stderr: 'A' })
  assert.throws(() => execute(writeModule(2, 1), ''), { message: 'A' })
  assert.throws(() => execute(writeModule(1, 1), ''), { message: /runtime check/i, output: 'A' })
})
