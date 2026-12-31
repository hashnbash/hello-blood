import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkSource, programInput, sourcePosition } from '../src/runner/compiler.ts'

test('the compiler input keeps the library and both package files byte-delimited', () => {
  const library = Uint8Array.of(0, 1, 255, 8)
  const main = 'namespace café\n// 🩸\n'
  const greetings = 'namespace greetings\n// こんにちは'
  const bytes = programInput(library, { mode: 'package', main, greetings })
  const view = new DataView(bytes.buffer)
  assert.equal(view.getUint32(0, true), library.length)
  assert.deepEqual(bytes.slice(4, 8), library)
  assert.equal(bytes[8], 1)
  assert.equal(view.getUint32(9, true), Buffer.byteLength(main))
  assert.equal(new TextDecoder().decode(bytes.slice(13)), main + greetings)
})

test('invalid input fails before downloading the compiler and the limit counts UTF-8 bytes', () => {
  const check = (main: string) => checkSource({ mode: 'program', main })
  assert.throws(() => check('  \t\n'), /Enter some Blood/)
  for (const invalid of ['\ud800', '\udfff', '\0']) assert.throws(() => check(invalid), /incomplete character/)
  const main = '🩸'.repeat(4096)
  check(main)
  assert.throws(() => check(main + 'a'), /16 KiB/)
  assert.throws(() => checkSource({ mode: 'package', main, greetings: 'a' }), /16 KiB/)
  assert.throws(() => checkSource({ mode: 'package', main: 'ok', greetings: '\0' }), /NUL/)
})

test('diagnostics convert Blood scalar columns to native UTF-16 ranges', () => {
  assert.deepEqual(sourcePosition('test\n🩸 é\tbroken', 2, 5), { line: 1, column: 5, length: 6 })
  assert.deepEqual(sourcePosition('\uFEFF🩸', 1, 1), { line: 0, column: 1, length: 2 })
  assert.deepEqual(sourcePosition('a\n', 2, 1), { line: 1, column: 0, length: 0 })
  assert.equal(sourcePosition('a', 1, 3), undefined)
  assert.equal(sourcePosition('a', 2, 1), undefined)
})
